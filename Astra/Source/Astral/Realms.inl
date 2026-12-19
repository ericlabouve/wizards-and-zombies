// A run keeps its chosen ground through restart, independently of the
// spellbook preview, which temporarily borrows the simulation.
Night::Stormflight Sky;
bool InDraw()const{return G.adventure&&RunChapter>=3;}
bool InSky()const{return G.adventure&&RunChapter==2;}
int RunGround=4,RunChapter=1;
bool SurvivalLoaded=false,AdventureLoaded=false,BossArtLoaded=false,SkyLoaded=false;
int ClearedChapters=0,ArrivalFrom=0;
bool FollowPortal=false;
static const TCHAR* AdventureTitle(int chapter){
    const TCHAR* names[]={TEXT("The Drowned Reliquary"),TEXT("Stormflight"),TEXT("The Last Draw"),TEXT("Beyond the Veil")};
    return names[FMath::Clamp(chapter,1,4)-1];
}
#include "AdventureProgress.inl"
FAdventureProgress AdventureProgress;
void TravelOn(){
    if(!G.adventure||!G.won)return;
    const int complete=1<<(RunChapter-1);
    if(!(ClearedChapters&complete)){ClearedChapters|=complete;Preferences(true);}
    if(RunChapter>=4)return;
    Chapter=++RunChapter;
    FollowPortal=RunChapter==2;
    AdventureProgress.carry(G,RunChapter);
    if(!G.online){Start();return;}
    // Change chapter on the exact winning relay tick, including during
    // replay. Preserve the socket, roster, clock and queued future frames.
    int heroes[4]{};
    for(int i=0;i<PartyCount;i++)heroes[i]=G.party[i].type;
    G.start(heroes[0],3,PartySeed,true);
    G.configureOnline(PartyCount,heroes);
    PrepareRealm();
    PartyEdges=0;PartyCast=-1;PartyElapsed=0;
    OnPartyStart();
}
static const TCHAR* RealmName(int ground){
    const TCHAR* titles[]={TEXT("Vesper Abbey"),TEXT("Mount Pyre"),TEXT("Cursed Elvin Forest"),TEXT("The Drowned Reliquary"),TEXT("Astra's World")};
    return titles[FMath::Clamp(ground,0,4)];
}
const TCHAR* RealmEnemy() const{
    if(G.adventure)return TEXT("Aster");
    const TCHAR* dragons[]={TEXT(""),TEXT("The Warden"),TEXT("The Elder"),TEXT("The Ancient"),TEXT("Big Mamma"),TEXT("Big Pappa")};
    return dragons[FMath::Clamp(G.dragon.round,0,5)];
}
void LoadGround(int ground){
    if(ground==3){
        if(!AdventureLoaded){LoadAdventureArt();AdventureLoaded=true;}
        // Preload before the relay’s loaded acknowledgement. The portal
        // opens mid-session without stopping the other clients’ clocks.
        if((PartyOn&&RunChapter<=2)||RunChapter==2){
            if(!SkyLoaded){LoadMountArt();LoadSkyArt();SkyLoaded=true;}
            if(!BossArtLoaded){LoadSurvivalBossArt();BossArtLoaded=true;}
        }
    }
    if(ground<3&&!SurvivalLoaded){
        LoadSurvivalArt();SurvivalLoaded=true;
    }
    if(ground<3&&!BossArtLoaded){LoadSurvivalBossArt();BossArtLoaded=true;}
    if(ground<3)SurvivalPaint(ground);
}
void PrepareRealm(){
    Trail={};Heard.Reset();Until=0;SpeechKey.Reset();
    LoadGround(G.map);
    // Only a continuous portal crossing earns the arrival message.
    // A chapter selected from the menu or a retry has no carry record.
    ArrivalFrom=G.adventure&&RunChapter>1&&AdventureProgress.chapter==RunChapter&&
        AdventureProgress.count==G.localPlayers?RunChapter-1:0;
    if(G.adventure){
        AdventureProgress.apply(G,RunChapter);
        if(RunChapter>1){
            G.meadowActive=false;G.opened=31;G.rebuildMap();
            G.living=G.pending=0;G.wave=RunChapter;G.dragon.hp=0;
            G.party[0].p={0,0};
            if(InSky()){
                Sky.start(G.localPlayers,FollowPortal,&G);
                for(int i=0;i<G.localPlayers;i++)G.party[i].p={Sky.players[i].x,0};
                FollowPortal=false;
            }else BeginDraw(RunChapter==4);
        }
    }
}
void DrawAdventure(){if(InSky())DrawSky();else if(InDraw())DrawBout();else AdventureWorld();}
bool RealmFixture(int number){
    if(number>=152&&number<=158){
        Friends=false;First=false;
        Activate(Endless);Activate(ChooseHero+2);
        Activate(Destination+(number==154?3:number==155?1:2));Activate(Launch);
        SBReview(number);return true;
    }
    if(number==151){
        Friends=false;First=false;
        Activate(Endless);Activate(ChooseHero);Activate(Destination+2);Activate(Launch);
        G.opened=1<<4;G.rebuildMap();G.spawn=60;G.invulnerable=30;
        auto& who=G.party[0];who.p={0,16};who.dir={0,-1};
        Bearing=Yaw(who.dir);Look=-5;
        return true;
    }
    if(number>=148&&number<=150){
        Friends=false;First=false;
        Activate(Endless);Activate(ChooseHero+3);Activate(Destination+2);Activate(Launch);
        G.opened=(1<<G.arena().roomCount)-1;G.rebuildMap();
        G.invulnerable=30;G.spawn=60;G.living=0;G.pending=1;for(auto& e:G.dead)e={};
        const V target=number==148?G.arena().chest:number==149?G.arena().altar:G.entry(0).sill;
        auto& who=G.party[0];
        who.dir=number==150?G.entry(0).inward*-1.f:V{.22f,-.98f}.unit();
        who.p=target-who.dir*2.55f;
        Bearing=Yaw(who.dir);Look=-14;
        if(number==148)PickupMotion.Chest=.39f;
        if(number==150)G.entryWards[0]={.85f,.34f};
        return true;
    }
    if(number>=140&&number<=147){
        const int map=number==140?0:number>=144?2:1;
        Friends=false;
        Activate(Endless);Activate(ChooseHero+1);Activate(Destination+1+map);Activate(Launch);
        G.opened=(1<<G.arena().roomCount)-1;G.rebuildMap();
        G.invulnerable=30;G.spawn=60;G.living=0;G.pending=1;for(auto& e:G.dead)e={};
        auto& who=G.party[0];
        if(number==140){
            who.p={-16.65f,7};who.dir={-1,0};
        }else if(map==1){
            who.p={0,9};who.dir={0,-1};
            G.placeDragon(number==141?3:4,1);G.dragon.p={-6,-6};
            G.dragon.hp=0;G.dragonPhase(11,2.15f);
            G.advanceDragon(2.17f);G.advanceDragon(.45f);
            if(number==143)G.advanceDragon(3.7f);
        }else{
            who.p=Sim::RootHeart+V{0,8};who.dir={0,-1};
            for(auto& k:G.trees)k={};
            G.keeperCount=0;
            auto& tree=G.trees[3];tree.hp=tree.maxHp=18630;
            tree.p=Sim::RootHeart;tree.dir={.6f,.8f};
            G.grovePhase=number==144?Sim::Sapling:number==145?Sim::Uprooting:Sim::Cursed;
            if(number==145)G.groveTime=1.54f;
            tree.hostile=number>=146;tree.rest=4;
            if(number==147)First=true;
        }
        Bearing=Yaw(who.dir);Look=map==0?-5:6;
        return true;
    }
    if(number>=130&&number<=139){
        Activate(Adventure);Activate(ChooseHero+2);
        Activate(Destination+(number==139?3:2));Activate(Launch);
        DrawReview(number);
        return true;
    }
    if(number>=120&&number<=129){
        Activate(Adventure);Activate(ChooseHero+((number-120)%4));
        Activate(Destination+1);Activate(Launch);
        SkyReview(number);
        return true;
    }
    if(number<110||number>119)return false;
    const int mode=number<114?number-110:number<117?number-114:3;
    Activate(mode==3?Adventure:Endless);
    Activate(ChooseHero+(number%4));
    Activate(Destination+(mode==3?0:mode+1));
    Activate(Launch);
    check(!Menu&&G.map==mode);
    if(number==113)ReliquaryReview();
    if(number>=114&&number<=116){
        G.opened=63;G.rebuildMap();G.pending=1;G.spawn=600;G.invulnerable=60;
        const V goal=G.dragon.p;
        G.party[0].p=goal+G.dragon.dir*10;
        G.party[0].dir=G.dragon.dir*(-1.f);
        Bearing=Yaw(G.party[0].dir);
    }else if(number>=117){
        G.enterDungeon();
        if(number==117)ReliquaryReview();
        if(number>=118){
            G.opened=31;G.rebuildMap();G.enterChapter(5);
            G.party[0].p=G.dragon.p+V{0,-4};G.party[0].dir={0,1};Bearing=180;
            G.awaitingRoom=false;G.pending=G.living=0;G.dialogue=1;
            if(number==119)G.advanceDialogue(true);
        }
    }
    UE_LOG(LogTemp,Display,TEXT("REALM launch %d map %d native %d"),number,G.map,int(G.nativeCombat));
    return true;
}
int RealmGoal()const{
    if(G.adventure){
        if(G.encounterLeft()||G.awaitingRoom||G.dialogue)return -1;
        const int next=G.meadowActive?G.meadowStage:G.chapter;
        return next<G.arena().roomCount?next:-1;
    }
    const auto& d=G.dragon;
    if(G.map<3)return d.state==0?FGoldenTrail::NextSeal(G,d.room):-1;
    return d.state==0&&d.room>=0&&d.room<G.arena().roomCount&&!(G.opened&(1<<d.room))?d.room:-1;
}
FString AdventurePlace() const{
    static const TCHAR* names[]={TEXT("Flooded Vestibule"),TEXT("Lantern Gallery"),TEXT("Ossuary"),TEXT("Scriptorium"),TEXT("Astral Engine"),TEXT("Pale Tribunal")};
    return G.meadowActive?TEXT("The Meadow"):names[FMath::Clamp(G.chapter,0,5)];
}
FString AdventureTask()const{
    if(G.meadowActive&&!G.meadowStarted&&!G.meadowStage)return TEXT("Leave camp");
    if(G.awaitingRoom||(G.meadowActive&&!G.meadowStarted))return TEXT("Enter the next area");
    if(G.encounterLeft())return FString::Printf(TEXT("%d remaining"),G.encounterLeft());
    if(G.meadowActive&&G.meadowStage==3)return TEXT("Enter the cave");
    if(G.chapter==5)return G.dragon.state==1?TEXT("Speak to Aster"):G.mirrorActive>0?TEXT("Spells reflected"):TEXT("Defeat Aster");
    return TEXT("Passage cleared");
}
static const TCHAR* AsterLine(int beat){
    static const TCHAR* lines[]={TEXT(""),TEXT("I raised the gravedigger first. Guess who dug up the rest?"),
        TEXT("Come home, Aster. Let them rest. You can still stop this."),
        TEXT("Stop? I sent a dead man home last night. His wife opened the door."),
        TEXT("Oh, that scream! I’ll raise the whole city just to hear it again."),
        TEXT("Aster? No pulse."),TEXT("You should know better by now."),TEXT("Next time, I’m raising you."),
        TEXT("You won this time. Think I’m running scared?"),TEXT("I’m leaving so I can break you on my terms."),TEXT("Catch me if you can, lil’ bitches!")};
    return lines[FMath::Clamp(beat,0,10)];
}
