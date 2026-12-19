// Opt-in native party. Every machine simulates every seat, including its own,
// from the relay's canonical 30 Hz stream. No local prediction mutates G.
#include "../../Relay/wire.inl"

TSharedPtr<IWebSocket> PartySocket;
TArray<TArray<uint8>> PartyQueue;
TArray<uint8> PartyFragment;
FString PartyStatus, PartyNames[4], PartyNotice, PartyToken, PartyURL;
int InitialChapter=1,PartySeed=0, PartyIDs[4]{}, PartyRetries=0;
double PartyLastFrameAt=0, PartyRetryAt=0, PartyDeadline=0, PartyConnectUntil=0;
bool PartyReplay=false, PartyRestored=false, PartyMissing=false, PartyComplete=false;
int64 PartyReplayEnd=-1;
bool PartyOn=false, PartyPlaying=false, PartyFailed=false;
int PartyID=0, PartyRun=0, PartyCount=2, PartyCast=-1, PartyEdges=0;
unsigned PartySequence=0, PartyFrame=0, PartyCheckpoint=0;
float PartyElapsed=0;
bool PartyActive() const{return PartyOn;}
#include "PartyMagic.inl"
#include "PartyMagicProbe.inl"

void PartyFail(FString Reason){
    if(PartyFailed||!PartyOn)return;
    if(InGamePanel)ClosePanel();
    PartyStatus=Reason.Left(110);
    UE_LOG(LogTemp,Warning,TEXT("ASTRA PARTY | %s"),*PartyStatus);
    if(PartyPlaying&&PartySocket.IsValid()&&PartySocket->IsConnected())PartySocket->Send(TEXT("{\"t\":\"leave\"}"));
    PartyFailed=true; PartyPlaying=false; Menu=true;
    if(PartySocket.IsValid()&&PartySocket->IsConnected())PartySocket->Close(4001);
}
void PartyDropSocket(int32 Code=1000){
    if(PartySocket.IsValid()){
        PartySocket->OnConnected().Clear();
        PartySocket->OnClosed().Clear();
        PartySocket->OnConnectionError().Clear();
        PartySocket->OnMessage().Clear();
        PartySocket->OnBinaryMessage().Clear();
        PartySocket->Close(Code);
        PartySocket.Reset();
    }
    PartyQueue.Reset(); PartyFragment.Reset();PartyMagicQueue.Reset();PartyMagicWait=0;
}
void PartyStop(){
    Waiting={};PartyCount=FMath::Clamp(PartyCount,2,4);
    if(PartyPlaying&&PartySocket.IsValid()&&PartySocket->IsConnected())PartySocket->Send(TEXT("{\"t\":\"leave\"}"));
    PartyDropSocket(PartyComplete?4002:PartyPlaying?4001:1000);
    PartyOn=PartyPlaying=false;PartyMagicArt.Reset();
    PartyToken.Reset();PartyNotice.Reset();PartyURL.Reset();
}
void PartyLost(){
    if(!PartyOn||PartyFailed||PartyRetryAt>0)return;
    if(!PartyPlaying||PartyToken.IsEmpty())return PartyFail(TEXT("Connection failed. Check private relay address and key."));
    const double Now=FPlatformTime::Seconds();
    if(!PartyDeadline)PartyDeadline=PartyLastFrameAt+8.;
    if(Now>=PartyDeadline||PartyRetries>=6)return PartyFail(TEXT("Party reconnect timed out."));
    // Never tear down a delegate from inside its own close callback.
    PartyRetryAt=Now+FMath::Min(1.,.22*(PartyRetries+1));
    PartyReplay=true;PartyRestored=false;PartyReplayEnd=-1;
    PartyNotice=TEXT("Reconnecting   /   Your party is still playing");
    PartyElapsed=0;PartyEdges=0;PartyCast=-1;
}
void PartyMessage(const FString& Line){
    if(!PartyOn||PartyFailed||PartyRetryAt>0)return;
    TSharedPtr<FJsonObject> Msg;
    FString Kind;
    if(!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Line),Msg)||!Msg.IsValid()||
        !Msg->TryGetStringField(TEXT("t"),Kind))return PartyFail(TEXT("Unexpected relay response"));
    if(Kind==TEXT("creation"))return PartyMagicMessage(Msg);
    if(Kind==TEXT("spellDeclined")){
        if(PartyPlaying)Notify(TEXT("Spell unavailable. Try again in a moment."));
        return;
    }
    if(Kind==TEXT("welcome")){
        FString Token;
        int ID=0;
        if(!Msg->TryGetNumberField(TEXT("id"),ID)||ID<=0||!Msg->TryGetStringField(TEXT("token"),Token)||Token.Len()!=32||
           (PartyReplay&&(ID!=PartyID||Token!=PartyToken)))return PartyFail(TEXT("Invalid party seat"));
        PartyToken=Token;PartyID=ID;
        return;
    }
    if(Kind==TEXT("resumed")){
        int RunID=0;
        uint32 Through=0;
        if(!PartyReplay||!PartyRestored||!Msg->TryGetNumberField(TEXT("run"),RunID)||RunID!=PartyRun||
           !Msg->TryGetNumberField(TEXT("tick"),Through)||Through<PartyFrame||Through-PartyFrame>240)
            return PartyFail(TEXT("Incomplete party replay"));
        // UE delivers text and binary callbacks in separate batches. Do
        // not assume that this marker arrives after the last replay frame.
        PartyReplayEnd=Through;
        return;
    }
    if(Kind==TEXT("error")||Kind==TEXT("expired")||Kind==TEXT("kicked")){
        FString Error=TEXT("Party ended");
        Msg->TryGetStringField(TEXT("message"),Error);
        if(Waiting.Enabled&&Kind==TEXT("error")&&Waiting.Count&&PartyRun==0){
            Note=Error.Left(90);return;
        }
        return PartyFail(Error);
    }
    if(Kind==TEXT("repair")||Kind==TEXT("desync"))return PartyFail(TEXT("Simulation mismatch. Check that all players have the same build."));
    if(Kind!=TEXT("room"))return;
    FString Phase;
    const TArray<TSharedPtr<FJsonValue>>* Players=nullptr;
    if(!Msg->TryGetStringField(TEXT("phase"),Phase)||!Msg->TryGetArrayField(TEXT("players"),Players)||
        Players->Num()>4||!PartyID)return PartyFail(TEXT("Invalid party roster"));
    if(Phase==TEXT("lobby")){
        if(Waiting.Enabled){
            PartyMagicQueue.Reset();PartyMagicArt.Reset();PartyMagicWait=0;
            GatherMessage(Msg,*Players);return;
        }
        if(PartyRun){
            FString Reason;
            Msg->TryGetStringField(TEXT("reason"),Reason);
            return PartyFail(Reason.IsEmpty()?FString(TEXT("The party ended. Join again from Online Party.")):Reason);
        }
        PartyStatus=FString::Printf(TEXT("Waiting for wizards   %d / %d"),Players->Num(),PartyCount);
        return;
    }
    int Run=0,Seed=0,Map=0,StartChapter=1;
    if(!Msg->TryGetNumberField(TEXT("run"),Run)||Run<=0||!Msg->TryGetNumberField(TEXT("seed"),Seed)||Seed<=0||
        !Msg->TryGetNumberField(TEXT("map"),Map)||Map<0||Map>4||Players->Num()!=PartyCount||
        (Map==3&&(!Msg->TryGetNumberField(TEXT("chapter"),StartChapter)||StartChapter<1||StartChapter>4)))
        return PartyFail(TEXT("Invalid party configuration"));
    if(Phase==TEXT("loading")){
        if(PartyRun==Run)return;
        if(Waiting.Enabled){Waiting.Loading=true;Go(Screen::Gather,LeaveRoom);SetupLink=0;}
        RunGround=Map;InitialChapter=RunChapter=StartChapter;
        FollowPortal=false;
        PartyStatus=FString(TEXT("Entering "))+(Map==3?AdventureTitle(RunChapter):RealmName(Map));
        LoadGround(Map);
        PartyRun=Run;PartyMagicQueue.Reset();PartyMagicArt.Reset();PartyMagicWait=0;
        PartySocket->Send(FString::Printf(TEXT("{\"t\":\"loaded\",\"run\":%d}"),PartyRun));
        return;
    }
    if(Phase!=TEXT("play")||Run!=PartyRun)return PartyFail(TEXT("Unexpected party phase"));
    if(Map!=RunGround||StartChapter!=InitialChapter||(PartyPlaying&&Seed!=PartySeed))return PartyFail(TEXT("Party world changed"));
    PartyMissing=false;
    int Heroes[4]={},Used=0,LocalSeat=-1;
    for(int i=0;i<PartyCount;i++){
        const TSharedPtr<FJsonObject>* P=nullptr;
        int ID=0;
        if(!(*Players)[i]->TryGetObject(P)||!P||!P->IsValid()||!(*P)->TryGetNumberField(TEXT("id"),ID)||
            !(*P)->TryGetStringField(TEXT("name"),PartyNames[i])||PartyNames[i].Len()>40||
            !(*P)->TryGetNumberField(TEXT("hero"),Heroes[i])||Heroes[i]<0||Heroes[i]>3||(Used&(1<<Heroes[i])))
            return PartyFail(TEXT("Invalid party member"));
        bool ConnectedSeat=false;
        if(!(*P)->TryGetBoolField(TEXT("online"),ConnectedSeat))return PartyFail(TEXT("Missing party presence"));
        if(!ConnectedSeat)PartyMissing=true;
        if(PartyPlaying&&(PartyIDs[i]!=ID||Heroes[i]!=G.party[i].type))return PartyFail(TEXT("Party roster changed"));
        PartyIDs[i]=ID;
        Used|=1<<Heroes[i];
        if(ID==PartyID)LocalSeat=i;
    }
    if(LocalSeat<0)return PartyFail(TEXT("Seat no longer available"));
    if(PartyPlaying){
        if(LocalSeat!=Seat)return PartyFail(TEXT("Party seat changed"));
        PartyRestored=PartyReplay;
        return;
    }
    PartySeed=Seed;PartyLastFrameAt=FPlatformTime::Seconds();
    Seat=LocalSeat;Hero=Heroes[Seat];
    G.start(Heroes[0],Map,Seed,true);
    G.configureOnline(PartyCount,Heroes);
    PrepareRealm();
    PartyPlaying=true;Menu=Paused=Focus=false;
    OnPartyStart();
    PartyMagicTrialStart();
    if(PartyFailed)return;
    if(!PartyMagicTrial&&SoloGod&&LocalSpells.IsEmpty())LoadLocalSpells();
    RestoreEquipped();
    UE_LOG(LogTemp,Display,TEXT("ASTRA PARTY | run %d | seat %d of %d | seed %d"),PartyRun,Seat+1,PartyCount,Seed);
}
bool PartyBoot(bool FromMenu=false){
    FString URL;
    if(!FParse::Value(FCommandLine::Get(),TEXT("PartyURL="),URL)){
        if(!FromMenu)return false;
        URL=FPlatformMisc::GetEnvironmentVariable(TEXT("ASTRA_PARTY_URL"));
        if(URL.IsEmpty())URL=TEXT("ws://127.0.0.1:8488/online");
    }
    if(!FromMenu){
        int desired=4;
        if(FParse::Value(FCommandLine::Get(),TEXT("PartyMap="),desired)&&desired>=0&&desired<3)GroundChoice=desired+1;
        PartyAdventure=desired==3;
        if(PartyAdventure){
            Chapter=1;FParse::Value(FCommandLine::Get(),TEXT("PartyChapter="),Chapter);
            Chapter=FMath::Clamp(Chapter,1,4);
        }
    }
    PartyOn=true; PartyFailed=false; Menu=true;
    PartyRun=PartyID=PartyEdges=0; PartyElapsed=0;
    PartyCast=-1; PartySequence=PartyFrame=PartyCheckpoint=0;
    int Wish=-1;
    FString Name=FString::Printf(TEXT("Wizard%d"),FMath::RandRange(1,9999));
    FParse::Value(FCommandLine::Get(),TEXT("PlayerName="),Name);
    FParse::Value(FCommandLine::Get(),TEXT("PartyHero="),Wish);
    if(FromMenu){Wish=Hero;if(!Alias.IsEmpty())Name=Alias;}
    else FParse::Value(FCommandLine::Get(),TEXT("PartySize="),PartyCount);
    PartyURL=URL;PartyToken.Reset();PartyNotice.Reset();
    PartyReplay=PartyRestored=PartyMissing=PartyComplete=false;PartyReplayEnd=-1;
    PartyDeadline=PartyRetryAt=0;PartyRetries=0;
    PartyStatus=TEXT("Connecting to private party");
    return PartyDial(Name,Wish);
}
bool PartyDial(FString Name,int Wish){
    const FString& URL=PartyURL;
    TMap<FString,FString> Headers;
    Headers.Add(TEXT("X-Astra-Client"),TEXT("astral-17"));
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
    PartyConnectUntil=FPlatformTime::Seconds()+2.;
    PartySocket=FWebSocketsModule::Get().CreateWebSocket(URL,FString(),Headers);
    PartySocket->SetTextMessageMemoryLimit(65536);
    PartySocket->OnConnected().AddLambda([this,Name,Wish](){
        auto Msg=MakeShared<FJsonObject>();
        if(PartyRetryAt>0||PartyFailed)return;
        Msg->SetStringField(TEXT("t"),PartyReplay?TEXT("resume"):Waiting.Enabled?TEXT("gather"):TEXT("join"));
        if(PartyReplay){
            Msg->SetStringField(TEXT("token"),PartyToken);
            Msg->SetNumberField(TEXT("tick"),PartyFrame);
            if(PartyFrame>=150)Msg->SetNumberField(TEXT("digest"),PartyCheckpoint);
            Msg->SetNumberField(TEXT("run"),PartyRun);
        }else Msg->SetBoolField(TEXT("canResume"),true);
        Msg->SetStringField(TEXT("build"),TEXT("astral-17"));
        Msg->SetStringField(TEXT("name"),Name);
        Msg->SetNumberField(TEXT("hero"),Wish);
        Msg->SetNumberField(TEXT("map"),PartyAdventure?3:GroundChoice?GroundChoice-1:4);
        if(PartyAdventure)Msg->SetNumberField(TEXT("chapter"),Chapter);
        Msg->SetNumberField(TEXT("size"),PartyCount);
        FString Encoded;
        FJsonSerializer::Serialize(Msg,TJsonWriterFactory<>::Create(&Encoded));
        PartySocket->Send(Encoded);
    });
    PartySocket->OnConnectionError().AddLambda([this](const FString&){PartyLost();});
    PartySocket->OnClosed().AddLambda([this](int32,const FString&,bool){PartyLost();});
    PartySocket->OnMessage().AddLambda([this](const FString& Line){PartyMessage(Line);});
    PartySocket->OnBinaryMessage().AddLambda([this](const void* Data,SIZE_T Size,bool Last){
        if(!PartyOn||PartyFailed||PartyRetryAt>0||PartyComplete||(Waiting.Enabled&&!PartyRun))return;
        // Keep a bounded backlog through initial Metal pipeline creation.
        // The relay retains digest history for 300 ticks. Never skip a tick.
        if(Size>44||PartyFragment.Num()+int(Size)>44||PartyQueue.Num()>=300)
            return PartyFail(TEXT("Party stream overflow"));
        PartyFragment.Append(static_cast<const uint8*>(Data),int(Size));
        if(Last){
            if(!PartyReplay)PartyLastFrameAt=FPlatformTime::Seconds();
            PartyQueue.Add(MoveTemp(PartyFragment));
        }
    });
    PartySocket->Connect();
    return true;
}
void PartyTick(float Dt, Sim::PlayerInput In,bool Third){
    if(!PartyPlaying||!PartySocket.IsValid())return;
    const double Now=FPlatformTime::Seconds();
    if(PartyReplay){
        if(Now>=PartyDeadline)return PartyFail(TEXT("Party reconnect timed out."));
        if(PartyRetryAt>0){
            if(Now>=PartyRetryAt){
                PartyDropSocket();
                PartyRetryAt=0;++PartyRetries;
                PartyDial(FString(),Hero);
            }
        }else if(PartyReplayEnd>=0&&int64(PartyFrame)+PartyQueue.Num()>=PartyReplayEnd){
            PartyReplay=false;PartyDeadline=0;PartyRetries=0;
            PartyLastFrameAt=Now;
            PartyNotice=TEXT("Catching up");
            UE_LOG(LogTemp,Display,TEXT("ASTRA PARTY | restored seat %d from %u through %u"),Seat+1,PartyFrame,unsigned(PartyReplayEnd));
        }else if(Now>=PartyConnectUntil)PartyLost();
        // A full replay can already hold 240 of 300 buffered ticks. Drain it
        // now, before another slow Metal frame can fill the remaining slots.
        if(PartyReplay||PartyFailed)return;
    }
    if(!PartyQueue.Num()&&Now-PartyLastFrameAt>1.75){PartyLost();return;}
    if(PartyQueue.Num()>8){
        PartyNotice=TEXT("Catching up");
        PartyEdges=0;PartyCast=-1;PartyElapsed=0;
    }else{
        PartyNotice=PartyMissing?TEXT("Teammate reconnecting"):TEXT("");
        if(In.flags&0xc000)PartyEdges&=~0xc000;
        if(In.flags&Sim::CounterMask)PartyEdges&=~Sim::CounterMask;
        PartyEdges|=In.flags&0xfc63;
        if(In.slot>=0)PartyCast=In.slot;
        PartyElapsed+=Dt;
        if(PartyElapsed>=1.f/30){
            PartyElapsed=FMath::Fmod(PartyElapsed,1.f/30);
            In.flags|=PartyEdges;In.slot=PartyCast;
            if(PartyCast>=0&&!InSky()&&!InDraw())In.flags&=~16;
            if((In.flags&2)&&!InSky()&&!InDraw()){
                In.flags&=~Sim::CounterMask;
                const int Prompt=G.nearby(Seat);
                In.flags|=(G.executionTarget(Seat)>=0?15:Prompt>=0&&Prompt<14?Prompt+1:15)<<10;
            }
            uint8 Bytes[10];
            FAstraWire::Write(Bytes,++PartySequence,In,Third);
            PartySocket->Send(Bytes,sizeof Bytes,true);
            PartyEdges=0;PartyCast=-1;
        }
    }
    // Preserve the order of every simulation tick and checkpoint, but let
    // inexpensive catch-up ticks consume a whole relay replay in one pass.
    const int Budget=PartyQueue.Num()>30?240:8;
    for(int i=0;i<Budget&&PartyQueue.Num();i++){
        if(i>=32&&!(i%8)&&FPlatformTime::Seconds()-Now>.012)break;
        auto& FrameData=PartyQueue[0];
        if(!PartyMagicStep(FrameData,PartyFrame+1))return;
        ++PartyFrame;
        if(InSky()||InDraw()){
            Sim::PlayerInput commands[4]{};
            bool views[4]{};
            if(!FAstraWire::Decode(G,FrameData.GetData(),FrameData.Num(),PartyFrame,commands,views))
                return PartyFail(TEXT("Invalid chapter controls"));
            if(InSky())SkyPartyStep(commands);
            else LastDrawPartyStep(commands,1.f/30);
        }else{
            if(!FAstraWire::Apply(G,FrameData.GetData(),FrameData.Num(),PartyFrame))
                return PartyFail(TEXT("Lost a synchronized game frame"));
            AfterStep();
        }
        PartyQueue.RemoveAt(0,1,EAllowShrinking::No);
        if(G.adventure&&G.won)TravelOn();
        if(PartyMagicTrial){PartyMagicTrialStep();if(PartyFailed)return;}
        // Exercise the online panel across a reconnect with the local pair probe.
        if((PartyFrame==30||PartyFrame==59||PartyFrame==72||PartyFrame==108||PartyFrame==128)&&
           Preview==TEXT("alice")&&PartyURL.StartsWith(TEXT("ws://127.0.0.1:"))&&
           FParse::Param(FCommandLine::Get(),TEXT("PanelProbe"))){
            if(PartyFrame==30)OpenPanel();
            if(PartyFrame==59)Plate(TEXT("party"),0);
            if(PartyFrame==72)Activate(Controls);
            if(PartyFrame==108&&Page==Screen::Controls)Activate(Back);
            if(PartyFrame==128&&Page==Screen::Vigil&&!Paused&&Selected==Controls){
                Activate(ResumeRun);
                UE_LOG(LogTemp,Display,TEXT("ASTRA PANEL online return passed"));
            }
        }
        if(PartyFrame==143&&Preview==TEXT("alice")&&FParse::Param(FCommandLine::Get(),TEXT("PanelProbe")))
            Plate(TEXT("party-world"),0);
        if(!(PartyFrame%150)){
            const unsigned Hash=InSky()?FSkyWire::Check(Sky):InDraw()?LastDrawHash():FAstraWire::Check(G);
            PartyCheckpoint=Hash;
            if(GatherProbeActive()&&PartyFrame==300&&GatherProbeRound==0&&Waiting.Lead()){
                OpenPanel();Activate(QuitRun);Activate(EndRun);
            }
            UE_LOG(LogTemp,Display,TEXT("ASTRA PARTY | frame %u | state %08x"),PartyFrame,Hash);
            if(FParse::Param(FCommandLine::Get(),TEXT("PartyExercise"))){
                FString capture;
                if(PartyFrame==900&&(Preview==TEXT("alice")||Preview==TEXT("ben"))&&
                    FParse::Value(FCommandLine::Get(),TEXT("ExerciseShot="),capture)&&capture.EndsWith(TEXT(".png")))
                    FScreenshotRequest::RequestScreenshot(capture,true,false);
                const auto& local=G.party[Seat];
                UE_LOG(LogTemp,Display,TEXT("ASTRA EXERCISE | wave %d | living %d | position %.2f %.2f | mana %.1f | xp %d"),
                    int(G.wave),int(G.living),local.p.x,local.p.z,double(G.player(Seat).castMana),int(G.player(Seat).xp));
            }
            PartySocket->Send(FString::Printf(TEXT("{\"t\":\"check\",\"run\":%d,\"tick\":%u,\"digest\":%u}"),PartyRun,PartyFrame,Hash));
        }
        if(G.won||G.over){
            // Keep the final HUD and let the relay close the connection
            // once slower clients have consumed this same terminal frame.
            PartySocket->Send(FString::Printf(TEXT("{\"t\":\"finished\",\"run\":%d}"),PartyRun));
            PartyComplete=true;PartyPlaying=false;
            if(Waiting.Enabled){
                Waiting.Loading=true;PartyStatus=TEXT("Finishing the run together");
                Menu=true;Go(Screen::Gather,LeaveRoom);
            }else PartyOn=false;
            PartyQueue.Reset();
            return;
        }
    }
}
