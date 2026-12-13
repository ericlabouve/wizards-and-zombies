    bool adventure, won, awaitingRoom, clueGiven;
#include "AdventureMeadow.inl"
    int chapter, dialogue, attackKind, duelTurns;
    int duelPhase;
    V escapeStart, escapeGate;
    float escapeClock;
    static constexpr float PortalCastEnd=2.65f, PortalRunEnd=5.25f, PortalEnd=7.4f;
    bool storyMoving()const{return duelPhase==1||duelPhase==3;}
    void beginEscape(){
        clearDuelThreats();
        duelPhase=3;dialogue=8;escapeClock=0;escapeStart=dragon.p;
        // Choose the longest clear stage crossing, preferring a path away from the party.
        const V away=(dragon.p-party[0].p).unit();
        constexpr V directions[]={{1,0},{.924f,.383f},{.707f,.707f},{.383f,.924f},
            {0,1},{-.383f,.924f},{-.707f,.707f},{-.924f,.383f},{-1,0},
            {-.924f,-.383f},{-.707f,-.707f},{-.383f,-.924f},{0,-1},
            {.383f,-.924f},{.707f,-.707f},{.924f,-.383f}};
        float best=-1000;
        escapeGate=dragon.p;
        for(V dir:directions){
            for(float dist=5.6f;dist>=1.35f;dist-=.35f){
                const V candidate=escapeStart+dir*dist, farEdge=candidate+dir*.7f;
                if(!inBounds(farEdge)||!clear(escapeStart,farEdge,.28f)||!clear(candidate,candidate,1.36f))continue;
                const float score=dist+dir.dot(away)*1.35f;
                if(score>best){best=score;escapeGate=candidate;}
                break;
            }
        }
        dragon.dir=(escapeGate-escapeStart).unit();dragonPhase(7,PortalEnd);
        for(int i=0;i<localPlayers;i++)party[i].moving=party[i].casting=0;
    }
    void advanceEscape(float dt){
        if(won||duelPhase!=3)return;
        escapeClock=low(PortalEnd,escapeClock+dt);
        const float run=clamp((escapeClock-PortalCastEnd)/(PortalRunEnd-PortalCastEnd),0,1);
        // Ease in for the first stride; cross the plane before the aperture shuts.
        const float stride=run<.2f?run*run/.36f:(run-.1f)/.9f;
        dragon.p=escapeStart+(escapeGate+dragon.dir*.65f-escapeStart)*stride;
        dragon.phase=escapeClock/PortalEnd;
        dragon.hurt=decay(dragon.hurt,dt);
        if(escapeClock<PortalEnd){dialogue=escapeClock<PortalCastEnd?8:escapeClock<PortalRunEnd?9:10;return;}
        dialogue=0;won=true;dragonPhase(8,1);
        emit(AdventureVictory,0,escapeGate,{},1,0);
    }
    float mirrorActive, mirrorWindup, mirrorRest, potionProgress, potionElapsed;
    static constexpr int MaxReflections=8;
    struct ReflectedBolt {
        bool active;
        V from,to,p;
        int owner,slot;
        float elapsed,duration,power;
    } reflections[MaxReflections];
    float rivalScale()const{return adventure?(duelPhase==2?2.f:1.f):dragon.scale;}
    bool reflectSpell(int owner,int slot,float power){
        if(!adventure||owner<0||owner>=localPlayers||mirrorActive<=0||!dragonTarget())return false;
        for(auto& shot:reflections)if(!shot.active){
            const V destination=party[owner].p;
            const float duration=clamp((destination-dragon.p).length()/12,.85f,1.6f);
            shot={true,dragon.p,destination,dragon.p,owner,slot,0,duration,clamp(power*.55f,12,duelPhase==2?36.f:28.f)};
            emit(MirrorReturn,owner,shot.from,shot.to,duration,slot);
            break;
        }
        return true;
    }
    void advanceMirror(float dt){
        for(auto& shot:reflections)if(shot.active){
            shot.elapsed+=dt;
            float fraction=clamp(shot.elapsed/shot.duration,0,1);
            shot.p=shot.from+(shot.to-shot.from)*fraction;
            if(fraction<1)continue;
            shot.active=false;
            const Actor& caster=party[shot.owner];
            if(caster.hp>0&&(caster.p-shot.to).length()<1.05f&&clear(shot.from,caster.p))
                wound(shot.owner,shot.from,shot.power);
        }
        if(!dragonTarget())return;
        if(mirrorActive>0){
            mirrorActive=decay(mirrorActive,dt);
            if(!mirrorActive)mirrorRest=duelPhase==2?5.8f:8.2f;
        }else if(mirrorWindup>0){
            mirrorWindup=decay(mirrorWindup,dt);
            if(!mirrorWindup)mirrorActive=duelPhase==2?2.1f:1.65f;
        }else{
            mirrorRest=decay(mirrorRest,dt);
            if(!mirrorRest)mirrorWindup=1.35f;
        }
    }
    void clearDuelThreats(bool keepSentries=false){
        for(int i=0;i<localPlayers;i++){auto& ps=player(i);ps.jumpHeight=ps.jumpVelocity=ps.windup=ps.recovery=0;ps.target=-1;}
        for(auto& shot:reflections)shot.active=false;
        for(auto& z:zones){
            // The potion interrupts combat in the same room. Leave planted
            // sentries in place, but clear shots aimed at the earlier form.
            if(keepSentries&&z.life>0&&z.pods>0)z.flight=0;
            else z.life=0;
        }
        for(auto& enemy:dead)enemy.hp=0;
        living=pending=0;
        mirrorWindup=mirrorActive=0;
        target=-1;windup=recovery=0;
    }
    void beginPotion(){
        clearDuelThreats(true);
        duelPhase=1;dialogue=5;potionElapsed=potionProgress=0;
        dragonPhase(7,6.75f);
        for(int i=0;i<localPlayers;i++)party[i].moving=party[i].casting=0;
    }
    void advancePotion(float dt){
        dragon.hurt=decay(dragon.hurt,dt);
        potionElapsed=low(6.75f,potionElapsed+dt);
        dragon.phase=potionProgress=potionElapsed/6.75f;
        if(potionElapsed<6.75f){
            dialogue=potionElapsed<1.75f?5:potionElapsed<4.15f?6:7;
            return;
        }
        duelPhase=2;dialogue=0;duelTurns=duelHitMask=0;
        dragon.hp=dragon.maxHp=1380;
        dragon.hex=dragon.hurt=dragon.poise=dragon.staggerGrace=0;
        dragon.range=17;dragonPhase(2,1.3f);mirrorRest=3.2f;
        invulnerable=1.4f;
        for(int i=0;i<localPlayers;i++){auto& a=party[i];a.hp=high(a.hp,75);a.returnTime=0;a.attack=.9f;player(i).invulnerable=1.4f;}
        emit(DuelStart,0,dragon.p,{},2,1);
    }
    int encounterLeft()const{return living+pending;}
    void startAdventure(int hero,unsigned randomSeed){start(hero,3,randomSeed);}
    void enterChapter(int next){
        chapter=next;wave=next+1;
        constexpr int counts[]={3,4,5,5,6,3};
        pending=counts[next];spawn=.25f;awaitingRoom=next>0;clueGiven=false;
        if(next>0)for(int i=0;i<localPlayers;i++){auto& wizard=party[i];wizard.hp=low(wizard.maxHp,wizard.hp+35);wizard.returnTime=0;}
        if(next==5){dragon.state=1;dragon.dir={0,-1};}
        emit(AdventureRoom,0,party[0].p,{},1,next);
    }
    void advanceDialogue(bool skip=false){
        if(!adventure||dialogue==0||won||over)return;
        if(duelPhase==3){
            const float next=skip||dialogue==10?PortalEnd:dialogue==8?PortalCastEnd:PortalRunEnd;
            advanceEscape(next-escapeClock);return;
        }
        if(duelPhase==1){
            const float next=skip||dialogue==7?6.75f:dialogue==5?1.75f:4.15f;
            advancePotion(next-potionElapsed);return;
        }
        if(dialogue<4&&!skip){++dialogue;return;}
        dialogue=0;windup=recovery=0;target=-1;
        dragon.dir=dragon.aim=(party[closestHuman(dragon.p)].p-dragon.p).unit();
        dragonPhase(2,1.3f);mirrorRest=4.8f;invulnerable=1.4f;
        for(int i=0;i<localPlayers;i++){auto& a=party[i];a.hp=high(a.hp,65);a.returnTime=0;a.attack=.9f;player(i).invulnerable=1.4f;}
        emit(DuelStart,0,dragon.p,{},1,0);
    }
    bool playerInChapter()const{
        if(!chapter)return true;
        const auto& r=arena().regions[chapter-1];
        for(int i=0;i<localPlayers;i++){
            const V p=party[i].p;
            if(party[i].hp>0&&absVal(p.x-r.x)<r.w*.5f&&absVal(p.z-r.z)<r.d*.5f)return true;
        }
        return false;
    }
    void dungeonSpawn(){
        const int type=chapter>0&&pending%4==0?4:pending%3==0&&chapter>0?3:0;
        const int offset=roll(3);V best=adventureSpawns[chapter][offset];float clearance=-1;
        for(int j=0;j<3;j++){
            V candidate=adventureSpawns[chapter][(offset+j)%3];float nearest=(candidate-party[closestHuman(candidate)].p).length();
            for(const auto& e:dead)if(e.hp>0)nearest=low(nearest,(e.p-candidate).length()+3);
            if(nearest>clearance){clearance=nearest;best=candidate;}
        }
        addDead(best,type);pending--;
    }
    void advanceDuel(float dt){
        if(dragon.state<2||won||storyMoving())return;
        advanceMirror(dt);
        auto& b=dragon;
        b.hurt=decay(b.hurt,dt);b.hex=decay(b.hex,dt);b.staggerGrace=decay(b.staggerGrace,dt);
        b.elapsed+=dt;b.phase=clamp(b.elapsed/b.duration,0,1);
        if(b.state==3){
            const V wizard=party[closestHuman(b.p)].p;
            V gap=wizard-b.p;float distance=gap.length();
            if(distance>.01f)b.dir=gap*(1/distance);
            if(distance>5.5f||!clear(b.p,wizard)){
                const V route=pursue(b.p,wizard);
                b.p=slide(b.p,route*dt*(b.hp<b.maxHp*.5f?2.9f:2.1f));
            }
            if(b.phase<1||distance>15||!clear(b.p,wizard))return;
            constexpr int pattern[]={0,1,0,2,1,2};
            attackKind=pattern[duelTurns++%6];b.aim=b.dir;
            b.breathLength=attackKind==0?fireLength(b.p,b.aim):7;
            dragonPhase(4,attackKind==2?1.65f:b.hp<b.maxHp*.5f?.85f:1.22f);
            emit(DuelTell,0,b.p,b.aim,b.duration,attackKind);return;
        }
        if(b.state==5){
            if(attackKind<2){
                for(int i=0;i<partySize();i++){
                    if(party[i].hp<=0||(duelHitMask&(1<<i)))continue;
                    V delta=party[i].p-b.p;float along=delta.dot(b.aim);
                    bool inside=attackKind==0?along>=0&&along<=b.breathLength&&absVal(delta.x*b.aim.z-delta.z*b.aim.x)<.9f:
                        absVal(delta.length()-b.phase*7)<.85f;
                    const bool overGroundRing=attackKind==1&&i<localPlayers&&player(i).jumpHeight>.36f;
                    if(inside&&!overGroundRing&&clear(b.p,party[i].p)){duelHitMask|=1<<i;wound(i,b.p,(attackKind==0?31:24)*(duelPhase==2?1.3f:1.f));}
                }
            }
        }
        if(b.phase<1)return;
        if(b.state==4){
            duelHitMask=0;dragonPhase(5,attackKind==1?1.35f:.64f);
            emit(DuelRelease,0,b.p,b.aim,b.duration,attackKind);
            if(attackKind==2&&living<3){
                const int summons=duelPhase==2&&living<=1?2:1;
                for(int i=0;i<summons;i++)addDead(adventureSpawns[5][(duelTurns+i)%3],i?0:3);
            }
        }else dragonPhase(3,b.hp<b.maxHp*.5f?.95f:1.55f);
    }
    int duelHitMask;
    void advanceAdventure(float dt){
        if(meadowActive){advanceMeadow(dt);return;}
        if(awaitingRoom){if(!playerInChapter())return;awaitingRoom=false;}
        if(pending&&living<3){
            spawn-=dt;
            if(spawn<=0){dungeonSpawn();spawn=.68f;}
        }
        if(!clueGiven&&!encounterLeft()){
            revivePartnerOnClear();
            clueGiven=true;emit(AdventureClue,0,party[0].p,{},1,chapter);
        }
        advanceDuel(dt);
    }
