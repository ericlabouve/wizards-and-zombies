// Packaged regression test only (-Trial=90). Keep every cut and normal
// simulation clock. Advance combat with lethal hits after a brief fight.
int TourStep=0,TourWave=0,TourGuard=0,TourKills=0,TourFrame=0;
void Tour(){
    if(G.won){
        if(++TourGuard==8){
            UE_LOG(LogTemp,Display,TEXT("ASTRA TOUR victory after %d guardians"),TourKills);
            FPlatformMisc::RequestExit(false);
        }
        return;
    }
    if(++TourFrame>2000||G.over){
        UE_LOG(LogTemp,Error,TEXT("ASTRA TOUR failed step %d wave %d boss %d state %d depth %d"),TourStep,G.wave,G.dragon.round,G.dragon.state,G.crossing.depth);
        FPlatformMisc::RequestExit(false);return;
    }
    for(int sub=0;sub<18;sub++){
        auto wipe=[&](){
            for(auto& actor:G.dead)actor={};
            G.living=G.pending=0;TourWave=G.wave;
        };
        switch(TourStep){
        case 0:
            G.opened=63;G.rebuildMap();G.discoverDragon();
            G.spawn=600;G.invulnerable=600;TourStep=1;break;
        case 1:
            if(G.dragonTarget()&&++TourGuard>=156){
                TourGuard=0;TourKills++;
                UE_LOG(LogTemp,Display,TEXT("ASTRA TOUR round %d guardian %d depth %d"),G.crossing.revolutions,G.dragon.round,G.crossing.depth);
                if(G.twinsApart())G.damageDragon(1e7f,true,0,-1,true);
                G.damageDragon(1e7f,true);
                TourStep=G.dragon.round<=2?2:G.dragon.round==5?4:G.dragon.round==6?8:1;
            }break;
        case 2:if(!G.courtScene()&&!G.descending()){wipe();TourStep=3;}break;
        case 3:if(G.wave!=TourWave)TourStep=1;break;
        case 4:if(G.firstLight()==1){wipe();TourStep=5;}break;
        case 5:if(G.newt.slot&&G.wave!=TourWave){G.damage(G.dead[G.newt.slot-1],1e7f,true);TourStep=6;}break;
        case 6:if(G.onStrand()&&!G.descending()){wipe();TourStep=7;}break;
        case 7:if(G.dragon.round==6)TourStep=1;else if(G.wave!=TourWave)wipe();break;
        case 8:if(G.descending())TourStep=9;break;
        case 9:if(!G.descending())TourStep=0;break;
        }
        G.step(1.f/60,{},{0,-1},0,-1,false,false,false,false);
        AfterStep();
        if(G.won||G.over)break;
    }
}
