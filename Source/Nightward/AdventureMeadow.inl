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
        if(localPlayers==2){auto& secondWizard=party[1];secondWizard.p=travel(wizard.p,{-1.5f,0});secondWizard.dir=wizard.dir;secondWizard.moving=secondWizard.casting=0;}
        enterChapter(0);buyDelay=.5f;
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
        if(!clueGiven&&!encounterLeft()){
            revivePartnerOnClear();
            const int sealBounty=meadowStage<3?arena().seals[meadowStage].cost:0;
            for(int i=0;i<localPlayers;i++)player(i).mana+=sealBounty;
            clueGiven=true;emit(MeadowCleared,0,party[0].p,{},float(sealBounty),meadowStage);
        }
    }
