// Inside Simulation. Treefolk are separate from the finite wave roster;
// they cannot hold a wave open or be selected by the shamblers' AI.
    enum GrovePhase { Roaming, Sapling, Uprooting, Cursed, Stilled };
    struct GroveKeeper {
        V p,dir,aim,route;
        float hp,maxHp,hurt,shield,windup,walk,fall,vinesBlock,rest,turn;
        bool hostile,warned,rake;
        int aggressor,strikes;
    } trees[4];
    static constexpr int FirstKeeper=MaxDead+1;
    static constexpr float SaplingTime=300.f, SproutTime=2.4f, BreakTime=5.2f;
    static constexpr V RootHeart={-16,4};
    GrovePhase grovePhase;
    int keeperCount;
    float groveTime;

    bool inForest()const{return map==2&&!training;}
    bool forestMovie()const{
        return inForest()&&((grovePhase==Sapling&&groveTime<SproutTime)||grovePhase==Uprooting);
    }
    bool treeTarget(int id)const{
        return inForest()&&id>=FirstKeeper&&id<FirstKeeper+4&&trees[id-FirstKeeper].hp>0;
    }
    bool treeHostile(int id)const{
        return treeTarget(id)&&trees[id-FirstKeeper].hostile;
    }
    void resetForest(){
        if(!inForest())return;
        grovePhase=Roaming;keeperCount=3;groveTime=0;
        // One on the opening path; two different, randomly selected outer glades.
        int rooms[]={0,1,2,3,4};
        for(int i=0;i<3;i++){
            const int j=i+roll(5-i),room=rooms[j];
            rooms[j]=rooms[i];
            auto& k=trees[i];k={};
            const Block bounds=i?arena().regions[room]:Block{-.5f,.2f,17,13,0};
            constexpr V refuges[]={{-5,-11},{17,-11},{-14,6},{13,11},{-5,20}};
            k.p=i?refuges[room]:V{0,-4};
            for(int attempt=0;attempt<80;attempt++){
                V p={bounds.x+(bounds.w-3.f)*(.001f*roll(1000)-.5f),
                     bounds.z+(bounds.d-3.f)*(.001f*roll(1000)-.5f)};
                if(!clear(p,p,1.18f)||(p-arena().chest).length()<3.1f||
                    (p-arena().altar).length()<2.5f||(p-CentaurSites[2].home).length()<2.7f||
                    (p-dragonSites[2][room].nest).length()<2.8f)continue;
                k.p=p;break;
            }
            k.dir=bearings[roll(12)];k.hp=k.maxHp=1380*3*1.5f;
            k.turn=.7f+roll(18)*.1f;
        }
    }
    void damageTree(int id,float base,bool personal,int who=0){
        if(!treeTarget(id)||base<=0)return;
        auto& k=trees[id-FirstKeeper];
        if(id==FirstKeeper+3&&grovePhase!=Cursed){
            k.vinesBlock=.88f;
            k.aim=(party[who].p-k.p).unit();
            return;
        }
        if((!personal&&!k.hostile)||k.shield>0)return;
        const float harm=base*(personal?player(who).powerScale:1.f);
        k.hurt=.23f;
        if(personal&&eventCount<MaxEvents/3)emit(Impact,who,k.p,{},harm);
        if(!k.warned){
            // Even a heavy opening spell leaves time to read the truce.
            k.hp=high(1.f,k.hp-harm);
            k.warned=true;k.shield=4.4f;k.windup=0;
            k.aim=(party[who].p-k.p).unit();
            if(k.aim.dot(k.aim)<.5f)k.aim=k.dir;
            k.dir=k.aim;
            return;
        }
        k.hp=high(0,k.hp-harm);
        if(personal&&k.hp<=k.maxHp-210.f){
            k.hostile=true;k.aggressor=who;k.turn=0;
        }
        if(k.hp>0)return;
        k.fall=2.f;k.windup=0;
        for(int i=0;i<localPlayers;i++)if(player(i).target==id){
            player(i).target=-1;player(i).autoLocked=false;
        }
        if(id==FirstKeeper+3){
            grovePhase=Stilled;groveTime=0;
            grantXP(4000);
            // Five full piles, inside the final battle site and clear of walls.
            for(int n=0;n<5;n++){
                const V end=k.p+bearings[n*2]*1.6f;
                dropShards(clear(k.p,end,.45f)&&inBounds(end)?end:k.p,11,true);
            }
        }else if(--keeperCount==0){
            grovePhase=Sapling;groveTime=0;
            // The roots break the seal if no one has reached Briar Hollow yet.
            if(!(opened&(1<<2))){opened|=1<<2;rebuildMap();discoverDragon();}
            auto& root=trees[3];root={};root.warned=true;
            root.p=RootHeart;root.dir={.6f,.8f};
            root.hp=root.maxHp=1380.f*3*4.5f;
        }
    }
    static constexpr float RootContact=.28f,RootBack=.4f,RakeRadius=2.75f;
    static constexpr float boughRadius(bool boss){return boss?5.4f:3.f;}
    bool inKeeperBlow(const GroveKeeper& k,bool boss,V p)const{
        if(k.rake)return (p-k.aim).length()<RakeRadius&&clear(k.p,p);
        const V d=p-k.p;
        return d.length()<boughRadius(boss)&&d.dot(k.dir)>-RootBack&&clear(k.p,p);
    }
    void fellBlow(GroveKeeper& k,bool boss){
        // A strike may land between render frames. The serial distinguishes
        // real impacts from interrupted attacks (a warning or a death).
        ++k.strikes;
        if(k.hostile){
            for(int i=0;i<localPlayers;i++){
                if(party[i].hp<=0||(!boss&&i!=k.aggressor))continue;
                if(inKeeperBlow(k,boss,party[i].p))wound(i,k.p,k.rake?48.f:boss?63.f:24.f);
            }
        }
        if(!boss)for(auto& e:dead)if(e.hp>0&&!e.pact&&!e.entrySlot){
            const V d=e.p-k.p;
            if(d.dot(d)<9.f&&d.dot(k.dir)>-.4f&&clear(k.p,e.p)){
                damage(e,150+wave*12.f,false,-1);
                if(e.hp>0)e.stun=high(e.stun,.75f);
            }
        }
    }
    void tickKeeper(GroveKeeper& k,float dt,bool boss){
        k.hurt=decay(k.hurt,dt);k.rest=decay(k.rest,dt);
        k.turn=decay(k.turn,dt);k.shield=decay(k.shield,dt);
        k.walk=0;
        if(k.shield>0)return;
        if(k.windup>0){
            const float before=k.windup;
            k.windup=decay(k.windup,dt/(boss?1.6f:1.12f));
            if(before>RootContact&&k.windup<=RootContact)fellBlow(k,boss);
            return;
        }
        const bool hunting=k.hostile&&(boss||party[k.aggressor].hp>0)&&accessible(k.p);
        if(hunting){
            const int who=boss?closestHuman(k.p):k.aggressor;
            const V goal=party[who].p, gap=goal-k.p;
            const float distance=gap.length();
            const bool sees=clear(k.p,goal);
            if(sees&&distance>.05f)k.dir=gap.unit();
            if(sees&&k.rest<=0&&distance<(boss?13.5f:2.65f)){
                k.rake=boss&&distance>4.6f;
                k.aim=goal;k.windup=1;k.rest=boss?2.7f:2.05f;
                return;
            }
            if(sees&&distance<(boss?3.6f:2.f))return;
            if(!sees||!clear(k.p,goal,.405f)){
                if(k.turn<=0||k.route.dot(k.route)<.1f){
                    k.route=pursue(k.p,goal,&partyRoutes[who]);k.turn=.18f;
                }
                k.dir=k.route;
            }
        }else{
            if(!boss&&k.rest<=0){
                for(const auto& e:dead)if(e.hp>0&&!e.pact&&!e.entrySlot){
                    const V d=e.p-k.p;
                    if(d.dot(d)<6.76f&&clear(k.p,e.p)){
                        if(d.dot(d)>.01f)k.dir=d.unit();
                        k.windup=1;k.rest=2.25f;k.turn=3.f;
                        return;
                    }
                }
            }
            if(k.turn<=0||!inBounds(k.p+k.dir*1.5f)||!clear(k.p,k.p+k.dir*1.35f,.68f)){
                const int start=roll(12);
                for(int i=0;i<12;i++){
                    const V dir=bearings[(start+i)%12],goal=k.p+dir*2.25f;
                    if(inBounds(goal)&&clear(k.p,goal,.68f)){k.dir=dir;break;}
                }
                k.turn=3.f+roll(50)*.1f;
            }
            // Step around players, never swing at them for blocking a path.
            for(int i=0;i<localPlayers;i++){
                const V d=party[i].p-k.p;
                if(d.dot(d)<3.f&&d.dot(k.dir)>0){k.dir=k.dir*-1;k.turn=2.2f;break;}
            }
        }
        const float speed=hunting?(boss?2.65f:1.86f):.72f;
        const V next=slide(k.p,k.dir*(dt*speed),hunting?.41f:.65f);
        k.walk=dt>0?(next-k.p).length()/dt:0;k.p=next;
    }
    void tickForest(float dt){
        if(!inForest())return;
        groveTime+=dt;
        for(auto& k:trees){
            k.fall=decay(k.fall,dt);k.vinesBlock=decay(k.vinesBlock,dt);
        }
        if(grovePhase==Sapling&&groveTime>=SaplingTime){
            grovePhase=Uprooting;groveTime=0;
        }
        if(grovePhase==Uprooting&&groveTime>=BreakTime){
            grovePhase=Cursed;groveTime=0;
            trees[3].hostile=true;trees[3].rest=1.4f;
        }
        if(forestMovie()||hordeFrozen())return;
        if(grovePhase==Roaming)for(int i=0;i<3;i++){
            if(trees[i].hp>0)tickKeeper(trees[i],dt,false);
        }
        if(grovePhase==Cursed)tickKeeper(trees[3],dt,true);
    }
    void forestSnapshot(float* out)const{
        float* p=out+3100;
        p[0]=float(grovePhase);p[1]=groveTime;p[2]=float(keeperCount);
        p[3]=grovePhase==Roaming?0:grovePhase==Sapling?clamp(groveTime/SaplingTime,0,1):1;
        p[4]=grovePhase==Sapling?SaplingTime-groveTime:0;
        p[5]=forestMovie();p[6]=p[7]=0;p[8]=inForest();
        for(int i=0;i<4;i++){
            const auto& k=trees[i];
            if(k.shield>0)p[6]=float(i+1);
            if(i<3&&k.hp>0&&k.hostile)p[7]++;
            auto* a=p+10+i*20;
            a[0]=k.p.x;a[1]=k.p.z;a[2]=k.dir.x;a[3]=k.dir.z;
            a[4]=k.hp;a[5]=k.maxHp;a[6]=k.hurt;a[7]=k.hostile;
            a[8]=k.shield;a[9]=k.windup;a[10]=k.walk;a[11]=k.fall;
            a[12]=k.vinesBlock;a[13]=k.aim.x;a[14]=k.aim.z;a[15]=k.rake;a[16]=float(k.strikes);
        }
    }
