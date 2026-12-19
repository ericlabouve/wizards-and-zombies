// The divers occupy existing heavy slots, so the horde still owns their
// movement, entry, targeting, XP, wave count, pacts and four-shard drop.
    enum BellPhase { BellHunt, BellDraw, BellToll, BellReturn };
    struct BellDiver {
        int slot,phase,crossed;
        float elapsed,cooldown;
        V center;
        float returnRadius;
        int caster;
    };
    static constexpr float BellRadius=8.25f,BellWindup=1.55f,BellTravel=1.25f,BellEcho=.38f;
    BellDiver divers[3];
    float bellRest;

    void assignBellDiver(Actor& e){
        if(map!=4||training)return;
        const int slot=int(&e-dead)+1;
        // addDead can reuse the old slot on the same tick as the death.
        BellDiver* freeSlot=nullptr;
        for(auto& b:divers){
            if(b.slot&&(b.slot==slot||dead[b.slot-1].hp<=0))b={};
            if(!b.slot&&!freeSlot)freeSlot=&b;
        }
        if(e.type!=2||!freeSlot||regent(e))return;
        freeSlot->slot=slot;
        freeSlot->cooldown=.65f;
        // The first two waves introduce the helm before normal brutes
        // arrive. Five Star Needle hits can silence the first helm.
        if(wave<=2)e.maxHp=e.hp=172.f+9.f*wave;
        e.speed=high(e.speed,1.36f);
    }
    bool bellBraced(const Actor& e)const{
        const int slot=int(&e-dead)+1;
        for(const auto& b:divers)
            if(b.slot==slot&&b.phase!=BellHunt)return true;
        return false;
    }
    bool bellNearTide(V center)const{
        // Reserve a second jump across the whole footprint of the toll.
        // A distant tide can still leave time to sound a bell on this shore.
        if(nativeShore||!orrery.serial)return false;
        const float gap=center.dot(tideHeading())-tideFront();
        return gap>=-BellRadius-orrery.speed*.65f&&
               gap<=BellRadius+orrery.speed*(BellWindup+BellTravel+.65f);
    }
    void restBell(BellDiver& b,float cooldown){
        const int slot=b.slot;
        b={};b.slot=slot;b.cooldown=cooldown;
    }
    void tollBell(BellDiver& b,Actor& e){
        const float radius=BellRadius*low(1,b.elapsed/BellTravel);
        // Resolve each crossing once. If two players collide with the ring
        // on the same tick, a dial reversal shelters both in either order.
        int struck=0,parry=-1;
        for(int i=0;i<partySize();i++){
            const int bit=1<<i;
            if(b.crossed&bit)continue;
            const auto& a=party[i];
            const V v=a.p-b.center;
            if(v.dot(v)>radius*radius)continue;
            b.crossed|=bit;
            if(a.hp<=0||!clear(b.center,a.p))continue;
            if(i<localPlayers&&player(i).jumpHeight>=.2f){
                if(parry<0&&resonatorAt(a.p)>=0)parry=i;
            }else struck|=bit;
        }
        if(parry>=0){
            b.phase=BellReturn;b.elapsed=0;b.returnRadius=radius;b.caster=parry;
            e.attack=high(e.attack,1.8f);
            return;
        }
        for(int i=0;i<partySize()&&e.hp>0;i++)if(struck&(1<<i)){
            auto& a=party[i];
            const float before=a.hp;
            wound(i,b.center,low(27,12+1.5f*wave));
            if(a.hp>0&&a.hp<before)
                a.p=travel(a.p,(a.p-b.center).unit()*1.85f,mounted(i)?MountedRadius:.41f);
        }
        if(b.elapsed>=BellTravel)restBell(b,5.6f);
    }
    void tickBellDivers(float dt){
        if(map!=4||training||over)return;
        bellRest=decay(bellRest,dt);
        for(auto& b:divers)if(b.slot){
            Actor& e=dead[b.slot-1];
            if(e.hp<=0||e.type!=2||e.pact==2){b={};continue;}
            // Native divers keep their armour, strikes, pursuit and loot.
            // Only the browser game uses the expanding, jump-timed toll.
            if(nativeShore){if(b.phase!=BellHunt)restBell(b,0);continue;}
            const V boss=dragon.p-e.p;
            const bool inCourt=dragonTarget()&&boss.dot(boss)<14*14&&clear(e.p,dragon.p);
            if(e.entrySlot||e.pact||hordeFrozen()||hordeFleeing()||inCourt){
                restBell(b,.65f);
                continue;
            }
            if(b.phase==BellHunt){
                b.cooldown=decay(b.cooldown,dt*(1-e.slow));
                if(b.cooldown>0||bellRest>0||e.stun>0||e.mind.shoveLeft>0||e.casting>0||bellNearTide(e.p))continue;
                // A diver hunts a real wizard. It won't waste a toll on a
                // follower, or begin a warning on the far side of a gate.
                int target=-1;
                float best=BellRadius-1;
                for(int i=0;i<localPlayers;i++){
                    const auto& a=party[i];
                    if(a.hp<=0)continue;
                    const float d=(a.p-e.p).length();
                    if(d<best&&clear(e.p,a.p)){target=i;best=d;}
                }
                if(target<0)continue;
                if(best>.01f)e.dir=(party[target].p-e.p).unit();
                b.center=e.p;b.phase=BellDraw;
                e.attack=BellWindup+BellTravel+.72f;
                bellRest=BellWindup+BellTravel+1.8f;
                continue;
            }
            if(b.phase==BellDraw&&(e.stun>0||e.mind.shoveLeft>0||(e.p-b.center).length()>.12f)){
                restBell(b,3.8f);
                continue;
            }
            b.elapsed+=dt;
            if(b.phase==BellDraw&&b.elapsed>=BellWindup){
                b.phase=BellToll;b.elapsed-=BellWindup;
                e.casting=.38f;
            }
            if(b.phase==BellToll)tollBell(b,e);
            if(b.phase==BellReturn&&b.elapsed>=BellEcho){
                // Feed the sound back through the visor. Returning the toll
                // is useful even against an elite many waves into a run.
                e.stun=high(e.stun,1.8f);
                emit(Beam,-1,party[b.caster].p,e.p,1.75f,7);
                damage(e,115.f+.5f*e.maxHp,true,b.caster);
                restBell(b,6);
            }
        }
    }

    // 32 canonical floats. No view-seat swapping in this block.
    void snapshotBellDivers(float* out)const{
        for(int i=0;i<32;i++)out[i]=0;
        if(map!=4||training)return;
        out[0]=1;out[1]=bellRest;out[2]=BellRadius;out[3]=BellWindup;out[4]=BellTravel;
        for(int i=0;i<3;i++){
            const auto& b=divers[i];
            if(!b.slot)continue;
            auto* row=out+5+i*9;
            row[0]=float(b.slot);row[1]=float(b.phase);
            row[2]=b.elapsed;row[3]=b.cooldown;
            row[4]=b.center.x;row[5]=b.center.z;
            row[6]=float(b.crossed);row[7]=b.returnRadius;row[8]=float(b.caster);
        }
    }
