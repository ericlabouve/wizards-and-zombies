// Opt-in native party. Every machine simulates every seat, including its own,
// from the relay's canonical 30 Hz stream. No local prediction mutates G.
#include "../../Relay/wire.inl"

TSharedPtr<IWebSocket> PartySocket;
TArray<TArray<uint8>> PartyQueue;
TArray<uint8> PartyFragment;
FString PartyStatus, PartyNames[4];
bool PartyOn=false, PartyPlaying=false, PartyFailed=false;
int PartyID=0, PartyRun=0, PartyCount=2, PartyCast=-1, PartyEdges=0;
unsigned PartySequence=0, PartyFrame=0;
float PartyElapsed=0;
bool PartyActive() const{return PartyOn;}

void PartyFail(FString Reason){
    if(PartyFailed||!PartyOn)return;
    PartyStatus=Reason.Left(110);
    UE_LOG(LogTemp,Warning,TEXT("ASTRA PARTY | %s"),*PartyStatus);
    PartyFailed=true; PartyPlaying=false; Menu=true;
    if(PartySocket.IsValid()&&PartySocket->IsConnected())PartySocket->Close();
}
void PartyStop(){
    PartyOn=PartyPlaying=false;
    if(PartySocket.IsValid()){
        PartySocket->OnConnected().Clear();
        PartySocket->OnClosed().Clear();
        PartySocket->OnConnectionError().Clear();
        PartySocket->OnMessage().Clear();
        PartySocket->OnBinaryMessage().Clear();
        PartySocket->Close();
        PartySocket.Reset();
    }
    PartyQueue.Reset(); PartyFragment.Reset();
}
void PartyMessage(const FString& Line){
    if(!PartyOn||PartyFailed)return;
    TSharedPtr<FJsonObject> Msg;
    FString Kind;
    if(!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Line),Msg)||!Msg.IsValid()||
        !Msg->TryGetStringField(TEXT("t"),Kind))return PartyFail(TEXT("Unexpected relay response"));
    if(Kind==TEXT("welcome")){Msg->TryGetNumberField(TEXT("id"),PartyID);return;}
    if(Kind==TEXT("error")||Kind==TEXT("expired")){
        FString Error=TEXT("Party ended");
        Msg->TryGetStringField(TEXT("message"),Error);
        return PartyFail(Error);
    }
    if(Kind==TEXT("repair")||Kind==TEXT("desync"))return PartyFail(TEXT("Simulation mismatch. Check that all players have the same build."));
    if(Kind!=TEXT("room"))return;
    FString Phase;
    const TArray<TSharedPtr<FJsonValue>>* Players=nullptr;
    if(!Msg->TryGetStringField(TEXT("phase"),Phase)||!Msg->TryGetArrayField(TEXT("players"),Players)||
        Players->Num()>4||!PartyID)return PartyFail(TEXT("Invalid party roster"));
    if(Phase==TEXT("lobby")){
        if(PartyRun)return PartyFail(TEXT("The party ended. Launch again to reconnect."));
        PartyStatus=FString::Printf(TEXT("Waiting for wizards   %d / %d"),Players->Num(),PartyCount);
        return;
    }
    int Run=0,Seed=0,Map=0;
    if(!Msg->TryGetNumberField(TEXT("run"),Run)||Run<=0||!Msg->TryGetNumberField(TEXT("seed"),Seed)||Seed<=0||
        !Msg->TryGetNumberField(TEXT("map"),Map)||Map!=4||Players->Num()!=PartyCount)
        return PartyFail(TEXT("Invalid party configuration"));
    if(Phase==TEXT("loading")){
        if(PartyRun==Run)return;
        PartyStatus=TEXT("Entering Astra's World");
        PartyRun=Run;
        PartySocket->Send(FString::Printf(TEXT("{\"t\":\"loaded\",\"run\":%d}"),PartyRun));
        return;
    }
    if(Phase!=TEXT("play")||Run!=PartyRun)return PartyFail(TEXT("Unexpected party phase"));
    if(PartyPlaying)return;
    int Heroes[4]={},Used=0,LocalSeat=-1;
    for(int i=0;i<PartyCount;i++){
        const TSharedPtr<FJsonObject>* P=nullptr;
        int ID=0;
        if(!(*Players)[i]->TryGetObject(P)||!P||!P->IsValid()||!(*P)->TryGetNumberField(TEXT("id"),ID)||
            !(*P)->TryGetStringField(TEXT("name"),PartyNames[i])||PartyNames[i].Len()>40||
            !(*P)->TryGetNumberField(TEXT("hero"),Heroes[i])||Heroes[i]<0||Heroes[i]>3||(Used&(1<<Heroes[i])))
            return PartyFail(TEXT("Invalid party member"));
        Used|=1<<Heroes[i];
        if(ID==PartyID)LocalSeat=i;
    }
    if(LocalSeat<0)return PartyFail(TEXT("Seat no longer available"));
    Seat=LocalSeat;Hero=Heroes[Seat];
    G.start(Heroes[0],4,Seed,true);
    G.configureOnline(PartyCount,Heroes);
    PartyPlaying=true;Menu=Paused=Focus=false;
    OnPartyStart();
    UE_LOG(LogTemp,Display,TEXT("ASTRA PARTY | run %d | seat %d of %d | seed %d"),PartyRun,Seat+1,PartyCount,Seed);
}
bool PartyBoot(bool FromMenu=false){
    FString URL;
    if(!FParse::Value(FCommandLine::Get(),TEXT("PartyURL="),URL)){
        if(!FromMenu)return false;
        URL=FPlatformMisc::GetEnvironmentVariable(TEXT("ASTRA_PARTY_URL"));
        if(URL.IsEmpty())URL=TEXT("ws://127.0.0.1:8488/online");
    }
    PartyOn=true; PartyFailed=false; Menu=true;
    PartyRun=PartyID=PartyEdges=0; PartyElapsed=0;
    PartyCast=-1; PartySequence=PartyFrame=0;
    int Wish=-1;
    FString Name=FString::Printf(TEXT("Wizard%d"),FMath::RandRange(1,9999));
    FParse::Value(FCommandLine::Get(),TEXT("PlayerName="),Name);
    FParse::Value(FCommandLine::Get(),TEXT("PartyHero="),Wish);
    if(FromMenu){Wish=Hero;if(!Alias.IsEmpty())Name=Alias;}
    else FParse::Value(FCommandLine::Get(),TEXT("PartySize="),PartyCount);
    TMap<FString,FString> Headers;
    Headers.Add(TEXT("X-Astra-Client"),TEXT("astral-3"));
    if(PartyCount<2||PartyCount>4){PartyFail(TEXT("PartySize must be 2, 3 or 4"));return true;}
    if(URL.StartsWith(TEXT("wss://"))){
        FString Key=FPlatformMisc::GetEnvironmentVariable(TEXT("ASTRA_PARTY_KEY"));
        if(Key.Len()<32||Key.Len()>128||Key.Contains(TEXT("\r"))||Key.Contains(TEXT("\n"))){
            PartyFail(TEXT("Set ASTRA_PARTY_KEY for this private relay"));return true;
        }
        Headers.Add(TEXT("X-Astra-Key"),Key);
    }else if(!URL.StartsWith(TEXT("ws://127.0.0.1:"))||URL.Contains(TEXT("@"))){
        PartyFail(TEXT("Use wss:// for a remote party"));return true;
    }
    PartyStatus=TEXT("Connecting to private party");
    PartySocket=FWebSocketsModule::Get().CreateWebSocket(URL,FString(),Headers);
    PartySocket->SetTextMessageMemoryLimit(8192);
    PartySocket->OnConnected().AddLambda([this,Name,Wish](){
        auto Msg=MakeShared<FJsonObject>();
        Msg->SetStringField(TEXT("t"),TEXT("join"));
        Msg->SetStringField(TEXT("build"),TEXT("astral-3"));
        Msg->SetStringField(TEXT("name"),Name);
        Msg->SetNumberField(TEXT("hero"),Wish);
        Msg->SetNumberField(TEXT("size"),PartyCount);
        FString Encoded;
        FJsonSerializer::Serialize(Msg,TJsonWriterFactory<>::Create(&Encoded));
        PartySocket->Send(Encoded);
    });
    PartySocket->OnConnectionError().AddLambda([this](const FString&){PartyFail(TEXT("Connection failed. Check private relay address and key."));});
    PartySocket->OnClosed().AddLambda([this](int32,const FString&,bool){PartyFail(TEXT("Party disconnected"));});
    PartySocket->OnMessage().AddLambda([this](const FString& Line){PartyMessage(Line);});
    PartySocket->OnBinaryMessage().AddLambda([this](const void* Data,SIZE_T Size,bool Last){
        if(!PartyOn||PartyFailed)return;
        // Keep a bounded backlog through initial Metal pipeline creation.
        // The relay retains digest history for 300 ticks. Never skip a tick.
        if(Size>44||PartyFragment.Num()+int(Size)>44||PartyQueue.Num()>=300)
            return PartyFail(TEXT("Party stream overflow"));
        PartyFragment.Append(static_cast<const uint8*>(Data),int(Size));
        if(Last)PartyQueue.Add(MoveTemp(PartyFragment));
    });
    PartySocket->Connect();
    return true;
}
void PartyTick(float Dt, Sim::PlayerInput In,bool Third){
    if(!PartyPlaying||!PartySocket.IsValid())return;
    PartyEdges|=In.flags&3;
    if(In.slot>=0)PartyCast=In.slot;
    PartyElapsed+=Dt;
    if(PartyElapsed>=1.f/30){
        PartyElapsed=FMath::Fmod(PartyElapsed,1.f/30);
        In.flags|=PartyEdges;In.slot=PartyCast;
        if(In.flags&2){
            const int Prompt=G.nearby(Seat);
            In.flags|=(Prompt>=0&&Prompt<14?Prompt+1:15)<<10;
        }
        uint8 Bytes[10];
        FAstraWire::Write(Bytes,++PartySequence,In,Third);
        PartySocket->Send(Bytes,sizeof Bytes,true);
        PartyEdges=0;PartyCast=-1;
    }
    const int Budget=PartyQueue.Num()>30?32:8;
    for(int i=0;i<Budget&&PartyQueue.Num();i++){
        const auto& FrameData=PartyQueue[0];
        if(!FAstraWire::Apply(G,FrameData.GetData(),FrameData.Num(),++PartyFrame))
            return PartyFail(TEXT("Lost a synchronized game frame"));
        PartyQueue.RemoveAt(0,1,EAllowShrinking::No);
        AfterStep();
        if(!(PartyFrame%150)){
            const unsigned Hash=FAstraWire::Check(G);
            UE_LOG(LogTemp,Display,TEXT("ASTRA PARTY | frame %u | state %08x"),PartyFrame,Hash);
            PartySocket->Send(FString::Printf(TEXT("{\"t\":\"check\",\"run\":%d,\"tick\":%u,\"digest\":%u}"),PartyRun,PartyFrame,Hash));
        }
        if(G.won||G.over){
            // Keep the final HUD and let the relay close the connection
            // once slower clients have consumed this same terminal frame.
            PartySocket->Send(FString::Printf(TEXT("{\"t\":\"finished\",\"run\":%d}"),PartyRun));
            PartyOn=PartyPlaying=false;
            PartyQueue.Reset();
            return;
        }
    }
}
