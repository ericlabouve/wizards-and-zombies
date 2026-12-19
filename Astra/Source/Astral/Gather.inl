// The relay owns the roster, wizard assignments, readiness and host. A local
// cursor moves immediately, but a vote or selection only changes on its echo.
struct FWaitingRoom {
    bool Enabled=false,Loading=false;
    FString Step=TEXT("gather");
    int Count=0,Host=0,Local=-1,Map=4,Chapter=1,Removing=0;
    struct FGuest {int ID=0,School=0;bool Ready=false;FString Name;};
    FGuest Guests[4];
    int Find(int id)const{
        for(int i=0;i<Count;i++)if(Guests[i].ID==id)return i;
        return -1;
    }
    bool Lead()const{return Local>=0&&Local<Count&&Guests[Local].ID==Host;}
    bool AllReady()const{
        for(int i=0;i<Count;i++)if(!Guests[i].Ready)return false;
        return Count>1;
    }
    FString Picture()const{
        int mask=0;
        for(int i=0;i<Count;i++)mask|=1<<Guests[i].School;
        FString name=Count==4?TEXT("quartet"):Count==3?TEXT("trio"):Count==2?TEXT("duo"):TEXT("hero");
        if(Count<4)for(int i=0;i<4;i++)if(mask&(1<<i))name+=FString::FromInt(i);
        return name+TEXT(".png");
    }
} Waiting;
bool Gathering()const{return Waiting.Enabled&&!InGamePanel&&Menu;}
bool InWaitingRoom()const{return Gathering()&&Page==Screen::Gather;}
void OpenGather(){
    Waiting={};Waiting.Enabled=true;
    Picked=false;Joining=true;SetupLink=0;
    Go(Screen::Gather,Alias.IsEmpty()?NameField:Launch);
}
void GatherMessage(const TSharedPtr<FJsonObject>& msg,const TArray<TSharedPtr<FJsonValue>>& list){
    auto& w=Waiting;
    const bool returning=PartyPlaying||PartyComplete||w.Loading;
    int priorHost=w.Host;
    FString previous=w.Step,reason;
    if(!msg->TryGetStringField(TEXT("step"),w.Step)||
        !(w.Step==TEXT("gather")||w.Step==TEXT("mode")||w.Step==TEXT("choose"))||
        !msg->TryGetNumberField(TEXT("host"),w.Host)||!msg->TryGetNumberField(TEXT("map"),w.Map)||
        !msg->TryGetNumberField(TEXT("chapter"),w.Chapter)||w.Map<0||w.Map>4||
        w.Chapter<1||w.Chapter>4||list.Num()<1||list.Num()>4)return PartyFail(TEXT("Invalid waiting room"));
    w.Count=list.Num();
    int taken=0;
    for(int i=0;i<w.Count;i++){
        const TSharedPtr<FJsonObject>* row=nullptr;
        auto& member=w.Guests[i];
        if(!list[i]->TryGetObject(row)||!row||!row->IsValid()||
           !(*row)->TryGetNumberField(TEXT("id"),member.ID)||member.ID<1||
           !(*row)->TryGetStringField(TEXT("name"),member.Name)||member.Name.Len()>40||
           !(*row)->TryGetNumberField(TEXT("hero"),member.School)||member.School<0||member.School>3||
           !(*row)->TryGetBoolField(TEXT("ready"),member.Ready)||(taken&(1<<member.School))||
           w.Find(member.ID)!=i)return PartyFail(TEXT("Invalid waiting room member"));
        taken|=1<<member.School;
    }
    w.Local=w.Find(PartyID);
    if(w.Local<0||w.Find(w.Host)<0)return PartyFail(TEXT("Your seat is no longer in the party"));
    if(w.Find(w.Removing)<0)w.Removing=0;
    if(Editing!=NameField)Alias=w.Guests[w.Local].Name;
    if(!QA()&&GConfig){
        GConfig->SetString(TEXT("Nightward.Astra"),TEXT("PartyName"),*w.Guests[w.Local].Name,GGameUserSettingsIni);
    }
    PartyCount=w.Count;Hero=w.Guests[w.Local].School;
    if(returning){
        if(GatherProbeActive())GatherProbeRound++;
        if(InGamePanel)ClosePanel();
        PartyQueue.Reset();PartyFragment.Reset();
        PartyPlaying=PartyComplete=PartyMissing=PartyReplay=PartyRestored=w.Loading=false;
        PartyFrame=PartySequence=PartyCheckpoint=PartyRun=PartyEdges=0;
        PartyElapsed=0;PartyCast=-1;PartyNotice.Reset();PartyRetries=0;PartyReplayEnd=-1;
        PartyRetryAt=PartyDeadline=0;
        Menu=true;Paused=false;G.over=G.won=false;G.online=false;
        Joining=true;SetupLink=0;ResetButtons();ResetFX();
    }
    if(previous!=w.Step||priorHost!=w.Host||returning){
        w.Removing=0;
        int initial=w.Step==TEXT("gather")?(w.Lead()?LockRoster:NameField):
            w.Step==TEXT("mode")?(w.Lead()?Endless:Settings):ChooseHero+Hero;
        if(returning||Page==Screen::Gather)Go(Screen::Gather,initial);
    }
    if(msg->TryGetStringField(TEXT("reason"),reason))Note=reason.Left(82);
    else if(InWaitingRoom())Note.Reset();
}
void RoomSend(const TCHAR* kind,int value=-1,int chapter=1){
    if(!PartySocket.IsValid()||!PartySocket->IsConnected()||PartyFailed)return;
    auto msg=MakeShared<FJsonObject>();
    msg->SetStringField(TEXT("t"),kind);
    const FString t=kind;
    if(t==TEXT("mode")){msg->SetNumberField(TEXT("map"),value);msg->SetNumberField(TEXT("chapter"),chapter);}
    if(t==TEXT("name"))msg->SetStringField(TEXT("name"),Alias);
    if(t==TEXT("ready"))msg->SetBoolField(TEXT("ready"),value>0);
    if(t==TEXT("start"))msg->SetBoolField(TEXT("force"),value>0);
    if(t==TEXT("pick"))msg->SetNumberField(TEXT("hero"),value);
    if(t==TEXT("lock"))msg->SetNumberField(TEXT("count"),value);
    if(t==TEXT("kick"))msg->SetNumberField(TEXT("id"),value);
    if(t==TEXT("end"))msg->SetNumberField(TEXT("run"),PartyRun);
    FString encoded;
    FJsonSerializer::Serialize(msg,TJsonWriterFactory<>::Create(&encoded));
    PartySocket->Send(encoded);
}
bool GatherAction(int id){
    auto& w=Waiting;
    if(id==Back){
        if(w.Removing){w.Removing=0;Selected=LeaveRoom;return true;}
        if(w.Lead()&&!PartyFailed&&!w.Loading&&w.Step!=TEXT("gather"))RoomSend(TEXT("back"));
        else ReturnHome();
        return true;
    }
    if(id==LeaveRoom){ReturnHome();return true;}
    if(id==UseQuick){
        Waiting={};Picked=false;Joining=true;Go(Screen::Choose,ChooseHero+Hero);return true;
    }
    if(id==Settings||id==Controls){SetupLink=id;return false;}
    if(id==NameField){Editing=id;Note.Reset();return true;}
    if(id==Launch){
        Alias.TrimStartAndEndInline();
        if(Alias.IsEmpty()){Note=TEXT("Enter a name first.");Editing=Selected=NameField;return true;}
        if(PartyFailed){PartyStop();OpenGather();}
        if(!PartyOn){PartyCount=2;PartyBoot(true);}
        else RoomSend(TEXT("name"));
        return true;
    }
    if(!PartyOn||w.Local<0||w.Loading||PartyFailed)return true;
    if(id==LockRoster&&w.Lead()){
        if(w.Count<2)Note=TEXT("Waiting for a second player.");
        else RoomSend(TEXT("lock"),w.Count);
    }
    if(id==KickYes&&w.Lead()&&w.Find(w.Removing)>=0){
        RoomSend(TEXT("kick"),w.Removing);w.Removing=0;Selected=LeaveRoom;
    }
    if(id>=KickIndex&&id<KickIndex+w.Count&&w.Lead()&&id!=KickIndex+w.Local){
        w.Removing=w.Guests[id-KickIndex].ID;Selected=Back;
    }
    if(w.Step==TEXT("mode")&&w.Lead()){
        if(id==Endless)RoomSend(TEXT("mode"),GroundChoice?GroundChoice-1:4);
        if(id==Adventure)RoomSend(TEXT("mode"),3,Chapter);
    }
    if(w.Step==TEXT("choose")){
        if(id>=ChooseHero&&id<ChooseHero+4)RoomSend(TEXT("pick"),id-ChooseHero);
        if(id>=Destination&&id<Destination+4&&w.Lead()){
            if(w.Map==3)RoomSend(TEXT("mode"),3,Chapter=id-Destination+1);
            else{GroundChoice=id-Destination;RoomSend(TEXT("mode"),GroundChoice?GroundChoice-1:4);}
        }
        if(id==RoomReady)RoomSend(TEXT("ready"),!w.Guests[w.Local].Ready);
        if(id==BeginMatch&&w.Lead())RoomSend(TEXT("start"),!w.AllReady());
    }
    return true;
}

template<class TH,class TR,class TT,class TB,class TK,class TC>
void DrawGather(float x,float y,float width,TH& heading,TR& rect,TT& text,TB& button,TK& key,TC& card){
    const FLinearColor gold(1,.68,.30),blue(.26,.81,1),white(.91,.95,1),fog(.62,.76,.83);
    const auto& w=Waiting;
    float half=(width-12)/2;
    auto line=[&](float dy,const FString& label,FLinearColor color){
        text(x,y+dy,label,20,color,false,false,width);
    };
    if(!PartyFailed&&(w.Loading||(PartyOn&&!w.Count))){
        heading(TEXT("Online Party"),TEXT("NIGHTWARD    /    PRIVATE RELAY"));
        line(212,PartyStatus,blue);button(LeaveRoom,x,y+618,half,55,TEXT("Leave party"));return;
    }
    if(int seat=w.Find(w.Removing);seat>=0&&!PartyFailed){
        heading(TEXT("Remove player?"),TEXT("PARTY    /    HOST"));
        line(213,w.Guests[seat].Name+TEXT(" will leave the party."),white);
        button(Back,x,y+306,half,55,TEXT("Cancel"),true);
        button(KickYes,x+half+12,y+306,half,55,TEXT("Remove"));return;
    }
    const bool connected=PartyOn&&!PartyFailed&&w.Local>=0;
    const bool host=connected&&w.Lead();
    if(w.Step==TEXT("gather")||!connected){
        heading(TEXT("Online Party"),TEXT("01    /    GATHER YOUR PARTY"));
        line(156,PartyFailed?PartyStatus:TEXT("Your name"),PartyFailed?gold:fog);
        button(NameField,x,y+181,width-183,54,Editing==NameField?Alias+TEXT("|"):Alias.IsEmpty()?TEXT("Enter name"):Alias);
        button(Launch,x+width-172,y+181,172,54,connected?TEXT("Update"):TEXT("Join"),!connected);
    }else if(w.Step==TEXT("mode")){
        heading(TEXT("Choose a game"),TEXT("02    /    PARTY TOGETHER"));
        if(host){
            button(Endless,x,y+157,half,63,TEXT("Endless Survival"),true);
            button(Adventure,x+half+12,y+157,half,63,TEXT("Adventure"),true);
        }else line(188,TEXT("Waiting for the host to choose a game."),blue);
    }else{
        const auto& me=w.Guests[w.Local];
        const bool story=w.Map==3;
        heading(story?TEXT("Adventure"):TEXT("Endless Survival"),TEXT("03    /    CHOOSE YOUR WIZARD"));
        for(int school=0;school<4;school++){
            const float cw=(width-30)/4,l=x+school*(cw+10);
            card(ChooseHero+school,school,l,y+140,cw,true,school==me.School);
            for(int j=0;j<w.Count;j++){
                const auto& p=w.Guests[j];if(p.School!=school)continue;
                text(l+cw*.5f,y+234,(p.Ready?FString(TEXT("✓ ")):FString())+p.Name,
                     17,p.Ready?blue:j==w.Local?gold:white,false,true,cw);
            }
        }
        line(280,story?TEXT("Starting chapter"):TEXT("Choose your ground"),gold);
        for(int i=0;i<4;i++){
            const bool on=story?w.Chapter==i+1:w.Map==(i?i-1:4);
            float left=x+(i%2)*(half+12),top=y+304+(i/2)*58;
            if(host)key(Destination+i,left,top,half,50,false,on,blue);
            else rect(left,top,half,50,on?FLinearColor(.025,.13,.2):FLinearColor(.008,.016,.027));
            text(left+half/2,top+25,story?AdventureTitle(i+1):RealmName(i?i-1:4),
                20,on?blue:host?white:fog,true,true,half-10);
        }
        button(RoomReady,x,y+437,host?half:width,58,me.Ready?TEXT("Unready"):TEXT("Ready"),!me.Ready);
        if(host)button(BeginMatch,x+half+12,y+437,half,58,w.AllReady()?TEXT("Begin game"):TEXT("Force start"),w.AllReady());
        int ready=0;for(int i=0;i<w.Count;i++)if(w.Guests[i].Ready)ready++;
        line(528,Note.IsEmpty()?FString::Printf(TEXT("%d of %d ready"),ready,w.Count):Note,Note.IsEmpty()?blue:gold);
        button(Controls,x,y+562,half,49,TEXT("My controls"));
        button(Settings,x+half+12,y+562,half,49,TEXT("Settings"));
        if(host)button(Back,x,y+627,half,50,TEXT("Back"));
        button(LeaveRoom,x+half+12,y+627,half,50,TEXT("Leave party"));
        return;
    }
    if(connected){
        for(int i=0;i<4;i++){
            const float row=y+263+i*56;
            rect(x,row,width,1,FLinearColor(.11,.18,.22));
            if(i>=w.Count){
                text(x+8,row+26,w.Step==TEXT("gather")?TEXT("Open seat"):TEXT("—"),19,fog);continue;
            }
            const auto& p=w.Guests[i];
            text(x+8,row+26,p.Name,22,i==w.Local?blue:white,false,false,272);
            text(x+289,row+26,p.ID==w.Host?(i==w.Local?TEXT("Host · You"):TEXT("Host")):i==w.Local?TEXT("You"):TEXT(""),18,gold);
            if(host&&i!=w.Local)button(KickIndex+i,x+width-115,row+6,115,43,TEXT("Remove"));
        }
        if(!Note.IsEmpty())line(509,Note,gold);
        else if(w.Step==TEXT("gather"))line(509,w.Count<2?TEXT("Gather two to four players."):host?
            TEXT("Lock the party when everyone has joined."):TEXT("Waiting for the host to lock the party."),fog);
        if(host&&w.Step==TEXT("gather"))button(LockRoster,x,y+543,half,53,TEXT("Lock party"),true);
        else if(host)button(Back,x,y+543,half,53,TEXT("Party room"));
        else button(Controls,x,y+543,half,53,TEXT("My controls"));
        button(Settings,x+half+12,y+543,half,53,TEXT("Settings"));
        button(LeaveRoom,x,y+621,half,53,TEXT("Leave party"));
    }else{
        line(310,Note.IsEmpty()?TEXT("Join the same private relay as your friends."):Note,Note.IsEmpty()?fog:gold);
        line(355,TEXT("The host chooses the game once everyone is here."),fog);
        button(Settings,x,y+453,half,51,TEXT("Settings"));
        button(Controls,x+half+12,y+453,half,51,TEXT("My controls"));
        button(Back,x,y+619,half,55,TEXT("Back"));
        if(!PartyOn)button(UseQuick,x+half+12,y+619,half,55,TEXT("Quick party"));
    }
}

int GatherProbeFrame=0,GatherProbeStage=-1,GatherProbeRound=0;
bool GatherProbeActive()const{
    return (Preview==TEXT("ash")||Preview==TEXT("ivy"))&&PartyURL.StartsWith(TEXT("ws://127.0.0.1:"));
}
void RunGatherProbe(){
    if(!InWaitingRoom()||PartyFailed||Waiting.Loading||Waiting.Count!=2)return;
    const int phase=Waiting.Step==TEXT("gather")?0:Waiting.Step==TEXT("mode")?1:2;
    if(GatherProbeStage!=phase){GatherProbeStage=phase;GatherProbeFrame=0;}
    const int frame=++GatherProbeFrame;
    if(frame==10&&Waiting.Lead())Plate(TEXT("gather"),phase+GatherProbeRound*3);
    if(phase==0&&frame==14&&Waiting.Lead())Activate(LockRoster);
    if(phase==1&&frame==16&&Waiting.Lead()){
        if(GatherProbeRound==0){Chapter=2;Activate(Adventure);}
        else{GroundChoice=2;Activate(Endless);}
    }
    if(phase!=2)return;
    if(frame==4)Activate(ChooseHero+Waiting.Local+2);
    if(frame==14)Activate(RoomReady);
    if(Waiting.Lead()&&frame>=17&&Waiting.AllReady()&&frame%11==6)Activate(BeginMatch);
}
