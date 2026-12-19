// Audio follows local simulation edges only. No sound or score clock feeds
// back into gameplay, so skips, retries and network catch-up cost no ticks.
struct FRealmAudioState{
    int SkyStage=-1,Grove=-1,Blows[4]{},DrawLine=0,Dialogue=0;
    bool Warning=false,LocalWarning=false;
    float OtherCast[4]{};
    double SentryShot[4]={-1,-1,-1,-1};
    float TimeInSky=-1,Boost=0,NextFlap=0;
    float TreeTime=-1,NextTread=0,ArrivalTime=-1;
    int DragonState=-1,Footfall=-1;
    bool Wall[3]{};
} RealmAudio;

FString RealmDialogue()const{
    if(!G.adventure||G.won||G.over)return {};
    auto heroLine=[&](const TCHAR* chapter,int cue){
        return FString::Printf(TEXT("%s%dw%d"),chapter,cue,G.party[0].type&3);
    };
    if(InSky()){
        using Flight=Night::Stormflight;
        switch(Sky.stage){
        case Flight::Portal:return heroLine(TEXT("af"),G.localPlayers>1?1:2);
        case Flight::Summit:
            if(Sky.age>=5.15f&&Sky.age<8.3f)return heroLine(TEXT("af"),3);
            if(Sky.age>=1.85f&&Sky.age<5.15f)return TEXT("af7");
            break;
        case Flight::Summon:return TEXT("af8");
        case Flight::Crash:if(Sky.age>=6.6f)return heroLine(TEXT("af"),4);break;
        case Flight::Lost:return heroLine(TEXT("af"),Sky.timedOut?5:6);
        default:break;
        }
        return {};
    }
    if(InDraw()){
        const int line=LastDrawVoice();
        if(line>0)return FString::Printf(TEXT("ad%d"),line);
        // The player can start a contest as soon as the rules appear.
        // Let the spoken instructions finish over the first seconds of play.
        const auto& previous=SoundStage.Spoken;
        if(SoundStage.Line.Live()&&(previous==TEXT("ad11")||previous==TEXT("ad12")||previous==TEXT("ad13")))return previous;
        return {};
    }
    if(G.dialogue==2||G.dialogue==5)return heroLine(TEXT("ar"),G.dialogue);
    return G.dialogue?FString::Printf(TEXT("ar%d"),G.dialogue):FString();
}

float FlightSound(){
    using Flight=Night::Stormflight;
    auto& mix=SoundStage;
    auto& st=RealmAudio;
    const auto phase=Sky.stage;
    const auto& rider=Sky.players[Seat];
    if(st.SkyStage!=int(phase)||Sky.age<st.TimeInSky){
        st.SkyStage=int(phase);st.TimeInSky=-1;
        st.Warning=st.LocalWarning=false;st.NextFlap=0;st.Boost=0;
        for(int j=0;j<4;j++){st.OtherCast[j]=0;st.SentryShot[j]=-1;}
    }
    auto hit=[&](float when,const TCHAR* key,float gain){
        if(st.TimeInSky<when&&Sky.age>=when&&Sky.age-when<.29f)mix.CueLocked(key,gain);
    };
    const bool foe=phase==Flight::Aster||phase==Flight::Summon||phase==Flight::Dragon;
    const bool dragon=phase==Flight::Dragon;
    if(phase==Flight::Lost||phase==Flight::Defeat)mix.StartMusic(TEXT("wake"),true,TEXT("wayfarer"));
    else if(phase==Flight::Crash||phase==Flight::Victory)mix.StartMusic(TEXT("wayfarer"),true,TEXT("wake"));
    else if(foe)mix.StartMusic(dragon?TEXT("wyrm"):TEXT("tempest"),true,dragon?TEXT("tempest"):TEXT("wyrm"));
    else mix.StartMusic(TEXT("stormflight"),true,TEXT("updraft"));
    mix.Ambience(TEXT("xsky"),Sky.flying()?.16f+.14f*FMath::Clamp(rider.speed/62.f,0.f,1.f):.15f);
    if(phase==Flight::Portal)hit(.71f,TEXT("srift"),.43f);
    if(phase==Flight::Summit){
        hit(.1f,TEXT("srift"),.36f);hit(3.05f,TEXT("xthunder"),.39f);
        hit(6.93f,TEXT("skey"),.28f);hit(8.f,TEXT("xwind"),.58f);
    }
    if(phase==Flight::Summon){
        hit(1.1f,TEXT("xthunder"),.39f);hit(2.86f,TEXT("xmother"),.67f);
    }
    if(phase==Flight::Crash){
        hit(2.33f,TEXT("xthunder"),.77f);hit(2.47f,TEXT("xstone"),.84f);
        hit(4.66f,TEXT("xwind"),.3f);
    }
    if(Sky.flying()){
        bool warning=false,local=false;
        for(const auto& bolt:Sky.bolts)if(bolt.active&&bolt.warning>0){
            warning=true;
            local|=bolt.player==Seat;
        }
        if(warning&&!st.Warning)mix.CueLocked(dragon?TEXT("xhiss"):TEXT("sbreath"),local?.49f:.23f);
        if(!warning&&st.Warning)mix.CueLocked(dragon?TEXT("xflame"):TEXT("xthunder"),st.LocalWarning?.54f:.33f);
        st.Warning=warning;st.LocalWarning=local;
        // The local release is cued on its exact simulation tick. Keep
        // the other riders behind it in the mix, with lateral falloff.
        static constexpr const TCHAR* Calls[]={TEXT("scast0"),TEXT("scast1"),TEXT("scast2"),TEXT("scast3")};
        for(int j=0;j<Sky.count;j++){
            const auto& ally=Sky.players[j];
            const float range=1.f/(1+.18f*FMath::Abs(ally.x-rider.x));
            if(j!=Seat&&ally.cast>st.OtherCast[j])mix.CueLocked(Calls[ally.wizard&3],.25f*range);
            if(ally.sentry.active&&ally.sentry.shotTime>st.SentryShot[j]&&ally.sentry.flight>0)
                mix.CueLocked(TEXT("shit"),(j==Seat?.16f:.081f)*range);
            st.OtherCast[j]=ally.cast;
            st.SentryShot[j]=ally.sentry.active?ally.sentry.shotTime:-1;
        }
        if(rider.turbo>st.Boost)mix.CueLocked(TEXT("xwind"),.52f);
        st.Boost=rider.turbo;
        if(dragon&&Sky.age>=st.NextFlap){
            mix.CueLocked(TEXT("xwing"),.16f);
            st.NextFlap=Sky.age+1.01f;
        }
    }
    st.TimeInSky=Sky.age;
    return foe?.96f:Sky.flying()?.69f+.24f*FMath::Clamp(rider.drift,0.f,1.f):.19f;
}

float RealmScore(){
    auto& mix=SoundStage;
    auto& st=RealmAudio;
    const auto& d=G.dragon;
    if(InSky())return FlightSound();
    if(InDraw()){
        const int line=LastDrawVoice(),movement=FMath::Clamp(LastDrawMusic(),0,3);
        static constexpr const TCHAR* Suites[]={TEXT("college"),TEXT("shadow"),TEXT("gloves"),TEXT("wayfarer")};
        static constexpr const TCHAR* Answers[]={TEXT("interval"),TEXT("mirror"),TEXT("knuckle"),TEXT("wake")};
        mix.StartMusic(Suites[movement],true,Answers[movement]);
        mix.Ambience(movement==3?TEXT("xmeadow"):TEXT("xcollege"),.17f);
        if(st.DrawLine!=line){
            if(line>=5&&line<=7)mix.CueLocked(line==7?TEXT("xthunder"):TEXT("sheal"),.31f);
            if(line==9)mix.CueLocked(TEXT("xglove"),.48f);
            if(line==14)mix.CueLocked(TEXT("srift"),.64f);
            st.DrawLine=line;
        }
        return line?.22f:movement==0?.46f:movement==3?.14f:.91f;
    }
    if(G.adventure){
        mix.Ambience(G.meadowActive?TEXT("xmeadow"):TEXT("xcavern"),.19f);
        if(st.Dialogue!=G.dialogue){
            st.Dialogue=G.dialogue;
            if(st.Dialogue==8)mix.CueLocked(TEXT("srift"),.44f);
        }
        if(G.won)mix.StartMusic(TEXT("wayfarer"),true,TEXT("wake"));
        else if(G.meadowActive)mix.StartMusic(TEXT("starling"),true,TEXT("braid"));
        else if(G.chapter==5&&d.state>=2){
            mix.StartMusic(G.duelPhase>=2?TEXT("banish"):TEXT("covenant"),true,
                G.duelPhase>=2?TEXT("covenant"):TEXT("banish"));
            return G.dialogue?.12f:.87f;
        }else mix.StartMusic(TEXT("reliquary"),true,TEXT("ledger"));
        return .06f;
    }
    const bool angry=G.inForest()&&(G.grovePhase==Sim::Uprooting||G.grovePhase==Sim::Cursed);
    const bool fighting=(d.state>=2&&d.state<=6)||d.state>=11;
    static constexpr const TCHAR* Places[]={TEXT("xabbey"),TEXT("xpyre"),TEXT("xwood")};
    static constexpr const TCHAR* Opening[]={TEXT("vesper"),TEXT("cinder"),TEXT("moonwell")};
    static constexpr const TCHAR* Second[]={TEXT("undercroft"),TEXT("ember"),TEXT("foxglove")};
    static constexpr const TCHAR* Beasts[]={TEXT("psalm"),TEXT("furnace"),TEXT("bramble")};
    const int where=FMath::Clamp(G.map,0,2);
    mix.Ambience(Places[where],G.volcanoMovie()?.33f:.19f);
    if(angry&&!fighting)mix.StartMusic(TEXT("bramble"),true,TEXT("shadow"));
    else if(fighting&&d.round>=4)
        mix.StartMusic(d.round==5?TEXT("maw"):TEXT("broodmother"),true,Beasts[where]);
    else if(fighting)mix.StartMusic(Beasts[where],true,TEXT("broodmother"));
    else mix.StartMusic(Opening[where],true,Second[where]);
    if(d.round>0){
        const float distance=(d.p-G.party[Seat].p).length();
        const float nearGain=1.f/(1.f+.067f*distance);
        const int step=FMath::FloorToInt(4.f*d.walked/(1.72f*FMath::Max(.01f,d.scale)));
        if(st.DragonState==15&&d.state==3)mix.CueLocked(TEXT("xtread"),.78f*nearGain);
        if(st.DragonState!=15&&d.state==15)mix.CueLocked(TEXT("xwing"),.48f*nearGain);
        if(st.DragonState==3&&d.state==3&&step>st.Footfall&&G.age>=st.NextTread&&distance<28.f){
            mix.CueLocked(TEXT("xtread"),((step&1)?.19f:.31f)*nearGain);
            st.NextTread=G.age+.16f;
        }
        // These are captions in sound for the sawtooth crack, panicked
        // witnesses, blast and the high wing beat. The opening thunder
        // and final land/roar are already timed by simulation events.
        if(d.state==11||d.state==12){
            const float before=st.DragonState==d.state?st.ArrivalTime:-1;
            auto cue=[&](float at,const TCHAR* name,float volume){
                if(before<at&&d.elapsed>=at&&d.elapsed-at<.19f)mix.CueLocked(name,volume);
            };
            if(d.state==11){
                if(G.map==1){
                    cue(.26f,TEXT("xstone"),.22f);
                    cue(.68f,TEXT("scrack"),.43f);
                    cue(1.12f,TEXT("xthunder"),.38f);
                    if(d.round==4){
                        cue(.51f,TEXT("xhiss"),.23f);
                        for(int i=0;i<7;i++)
                            cue(1.29f+.112f*i,i%3?TEXT("sstep"):TEXT("xtread"),.23f-.022f*i);
                    }
                }else cue(1.37f,TEXT("xwind"),.28f);
            }else if(G.map==1){
                cue(.33f,TEXT("xflame"),.54f);
                cue(.84f,TEXT("xstone"),.27f);
                cue(1.49f,TEXT("xwing"),.48f);
                cue(2.13f,TEXT("xstone"),.23f);
                cue(2.63f,TEXT("xwing"),.31f);
            }else{
                cue(1.11f,TEXT("xwing"),.42f);
                cue(2.29f,TEXT("xwing"),.6f);
            }
        }
        st.ArrivalTime=d.elapsed;
        st.DragonState=d.state;
        st.Footfall=step;
    }
    if(G.inForest()){
        if(st.Grove!=G.grovePhase){
            st.Grove=G.grovePhase;st.TreeTime=-1;
            if(st.Grove==Sim::Sapling)mix.CueLocked(TEXT("sheal"),.58f);
            if(st.Grove==Sim::Uprooting)mix.CueLocked(TEXT("xroot"),.83f);
            if(st.Grove==Sim::Stilled)mix.CueLocked(TEXT("xgroan"),.73f);
        }
        if(st.Grove==Sim::Uprooting){
            // Leaf and root sounds follow the same keyframes as the limb
            // release. Never replay past sounds after a cinematic skip.
            auto beat=[&](float when,const TCHAR* key,float gain){
                if(st.TreeTime<when&&G.groveTime>=when&&G.groveTime-when<.25f)
                    mix.CueLocked(key,gain);
            };
            beat(.68f,TEXT("xbranch"),.51f);
            beat(1.91f,TEXT("xbranch"),.43f);
            beat(2.5f,TEXT("xtread"),.65f);
            beat(3.01f,TEXT("xtread"),.84f);
            beat(3.11f,TEXT("xbough"),.77f);
        }
        st.TreeTime=G.groveTime;
        for(int i=0;i<4;i++){
            const auto& tree=G.trees[i];
            if(i<3){
                if(tree.shield>4.05f&&!st.Wall[i]){
                    const float distance=(tree.p-G.party[Seat].p).length();
                    mix.CueLocked(TEXT("xblossom"),.48f/(1.f+.064f*distance));
                }
                st.Wall[i]=tree.shield>0;
            }
            if(st.Blows[i]!=tree.strikes){
                const float distance=(tree.p-G.party[Seat].p).length();
                if(i==3||distance<16)mix.CueLocked(TEXT("xroot"),.57f/(1+.04f*distance));
                st.Blows[i]=tree.strikes;
            }
        }
    }
    if(fighting)return FMath::Clamp(.41f+1.f-d.hp/FMath::Max(1.f,d.maxHp),.34f,1.f);
    return angry?.88f:.06f;
}
