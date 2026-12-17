    bool meadowActive,meadowStarted;
    int meadowStage,meadowOpened;
    bool inMeadowCamp(V p)const{return meadowActive&&p.x<0&&p.z>=meadowSafeLine;}
    void beginMeadowStage(int next){
        meadowStage=next;meadowStarted=false;clueGiven=false;
        pending=meadowCounts[next];spawn=.15f;wave=1;
    }
    void enterDungeon(){
        meadowActive=false;meadowStarted=false;opened=0;
        clearShardPiles();clearDuelThreats();rebuildMap();
        auto& wizard=party[0];
        wizard.p={0,9};wizard.dir={0,-1};wizard.moving=wizard.casting=0;
        for(int i=1;i<localPlayers;i++){
            auto& ally=party[i];
            ally.p=spawnBesideLeader(i);ally.dir=wizard.dir;ally.moving=ally.casting=0;
        }
        enterChapter(0);
        for(int i=0;i<localPlayers;i++)player(i).buyDelay=.5f;
        emit(DungeonEntered,0,wizard.p,{},1,0);
    }
    void interactMeadow(int id,int who=0){
        if(!meadowStarted||encounterLeft())return;
        if(id==11&&meadowStage==3){enterDungeon();return;}
        if(id<1||id>3||id!=meadowStage+1)return;
        const Gate& gate=arena().seals[id-1];
        if(player(who).mana<gate.cost)return;
        player(who).mana-=gate.cost;opened|=1<<(id-1);meadowOpened=opened;
        rebuildMap();beginMeadowStage(id);player(who).buyDelay=.5f;
        emit(MeadowOpened,who,party[who].p,{},1,id);
    }
    // The last kill and the next seal can come from different seats in a
    // single tick. Finish the old encounter before another seat changes rooms.
    void finishEncounter(){
        if(!adventure||over||clueGiven||awaitingRoom||encounterLeft()||(meadowActive&&!meadowStarted))return;
        revivePartnerOnClear();
        clueGiven=true;
        if(meadowActive){
            const int sealBounty=meadowStage<3?arena().seals[meadowStage].cost:0;
            for(int i=0;i<localPlayers;i++)player(i).mana+=sealBounty;
            emit(MeadowCleared,0,party[0].p,{},float(sealBounty),meadowStage);
        }else emit(AdventureClue,0,party[0].p,{},1,chapter);
    }
    void advanceMeadow(float dt){
        if(!meadowStarted){
            bool entered=false;
            for(int i=0;i<localPlayers;i++){
                const V p=party[i].p;
                if(party[i].hp<=0)continue;
                if(!meadowStage)entered|=!inMeadowCamp(p);
                else{
                    const Block& area=meadowArena.regions[meadowStage-1];
                    entered|=absVal(p.x-area.x)<=area.w*.5f-.65f&&absVal(p.z-area.z)<=area.d*.5f-.65f;
                }
            }
            if(!entered)return;
            meadowStarted=true;
        }
        if(pending&&(spawn-=dt)<=0){
            const int index=(meadowCounts[meadowStage]-pending)%3;
            addDead(meadowSpawns[meadowStage][index],0);pending--;spawn=.85f;
        }
        finishEncounter();
    }
