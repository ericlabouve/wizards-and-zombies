// A full party travels together. The world stops for the crossings, and
// the new collision map becomes live on exactly the same tick for all seats.
    struct Crossing {
        int depth,destination;
        float left;
        int revolutions,landingWave,returnWave;
    } crossing;
    static constexpr int Eclipse=4,Heal=5;
    static constexpr float RewindDuration=20.f,HealDuration=14.f;
    float crossingDuration()const{
        if(crossing.destination==Eclipse)return RewindDuration;
        if(crossing.destination==Heal)return HealDuration;
        if(nativeShore)return crossing.destination==2?14.f:10.5f;
        return FallDuration;
    }
    bool lastSaltWave()const{
        return onStrand()&&crossing.landingWave>0&&wave>=crossing.landingWave+2;
    }
    // Keep the wave number climbing. Each passage through the eclipse
    // also strengthens the guardians and makes the star tide turn sooner.
    float echoPower()const{return map==4?float(crossing.revolutions):0.f;}
    static constexpr float FallDuration=5.2f;
    // One mechanical consequence of reaching the salt moon. Press jump
    // again in the air to trade height for a close-range shockwave.
    static constexpr float DiveVelocity=-11.f;
    bool onStrand()const{return map==4&&crossing.depth==3&&!training;}
    void breakSalt(int id,float drop){
        const auto p=party[id].p;
        // A fast double tap is a quick escape. Wait for the crest to
        // displace the crowd. Rapid taps cannot keep a pack stunned.
        const float power=clamp((drop-.45f)/1.f,0,1);
        const float radius=1.35f+2.1f*power;
        emit(SaltBreak,id,p,{},radius);
        if(dragon.round==6&&dragonTarget()&&power>=.75f&&dragon.staggerGrace<=0&&
           (dragon.p-p).length()<=radius&&clear(p,dragon.p)){
            dragon.staggerGrace=5;
            dragonPhase(6,1.55f);
            damageDragon(420,true,id);
        }
        for(auto& e:dead){
            if(e.hp<=0||e.entrySlot||e.pact)continue;
            const V delta=e.p-p;
            if(delta.dot(delta)>radius*radius||!clear(p,e.p))continue;
            if(power>=.75f&&!glassBody(e)&&!regent(e)){
                e.casting=0;e.stun=high(e.stun,.46f);
                e.mind.shove=delta.unit()*(e.type==2?1.15f:2.1f);
                e.mind.shoveLeft=ShoveTime;
            }
            damage(e,7.f+65.f*power*power,true,id);
        }
    }
    bool descending()const{return map==4&&crossing.left>0;}
    void openDepth(int next){
        if(map!=4||training||crossing.depth>=next||descending())return;
        crossing.destination=next;
        crossing.left=crossingDuration();
    }
    // The bays transfer a strip of shoreline to its neighbour, bending
    // the original room boundaries. A negative index is the open beach.
    int shoreRoom(V p)const{
        for(const auto& bay:tideBays){
            if(p.x>=bay.x0&&p.x<=bay.x1&&p.z>=bay.z0&&p.z<=bay.z1)return bay.room;
        }
        for(int i=0;i<arena().roomCount;i++){
            const auto& r=arena().regions[i];
            if(absVal(p.x-r.x)<=r.w*.5f&&absVal(p.z-r.z)<=r.d*.5f)return i;
        }
        return -1;
    }
    bool submerged(int i)const{
        const auto& b=tideLines[i];
        // The two side beaches and their long divider runs form one open strand.
        return (opened&b.mask)==b.mask&&(crossing.depth>=b.depth||
                (nativeShore&&(b.mask==1||b.mask==2)));
    }
    void rebuildShore(){
        int count=0;
        for(int i=0;i<activeMap.count;i++){
            if(submerged(i))continue;
            activeMap.walls[count++]=activeMap.walls[i];
        }
        const auto& banks=tideBanks[crossing.depth];
        for(int i=0;i<banks.count;i++)activeMap.walls[count++]=banks.ledge[i];
        activeMap.count=count;
    }
    bool nextTwinReveal()const{return crossing.depth==2&&dragon.round==3&&dragon.state==11;}
    void returnToWake(){
        const int cycle=crossing.revolutions+1;
        crossing={};crossing.revolutions=cycle;crossing.returnWave=wave+1;
        // Retain the run, including its RNG streams, earned spells, keys,
        // collected shards, pearl memories, XP and permanent spell damage.
        // Active magic and corpses belong to the world that just collapsed.
        opened=nativeShore?3:0;
        for(auto& t:assistLeft)t=0;
        blessings=arrivalSequence=0;
        pause=bellRest=dragonSlow=0;
        pending=living=fallenCursor=0;
        clearShardPiles();
        for(auto& a:dead)a={};
        for(auto& a:fallen)a={};
        for(auto& a:calls)a={};
        for(auto& a:creations)a={};
        for(auto& a:zones)a={};
        for(auto& a:divers)a={};
        for(auto& a:entryWards)a={};
        ink={};newt={};orrery={};centaur={};mountOwner=0;
        centaur.parked=CentaurSites[map].home;
        centaur.dir=CentaurSites[map].direction;
        rebuildMap();
        resetDragon();
        for(int i=0;i<partySize();i++){
            auto& a=party[i];
            const int type=a.type;
            a={};a.type=type;a.dir={0,-1};a.boost=1;a.attack=1.4f+i*.3f;
            a.hp=a.maxHp=100;
            a.p=OpeningPlaces[i];
            if(i>=localPlayers)continue;
            const auto earned=player(i);
            prepareHuman(i,type);
            restoreProgress(earned.xp,earned.learned,i);
            auto& ps=player(i);
            ps.mana=earned.mana;
            ps.powerScale=earned.powerScale;
            ps.invulnerable=2;
            ps.jumpHeld=true;
            manta[i]={};lostGuardians[i]={};
            reflectStrength[i]=terrainReturnRest[i]=rescueRest[i]=0;
        }
        nextWave();
    }
    void arriveBelow(){
        // Neither ending is a terrain index. Only the first returns to shore.
        if(crossing.destination==Heal){won=true;return;}
        if(crossing.destination==Eclipse){returnToWake();return;}
        if(crossing.destination==3)crossing.landingWave=wave;
        crossing.depth=crossing.destination;
        // The last shell shatters, removing any seals the party left intact.
        if(crossing.depth>=2)opened=63;
        rebuildMap();
        // Give native riders a clear landing strip and time to orient. The
        // browser keeps its original cut and recovery at the transit point.
        if(!nativeShore&&nextTwinReveal())advanceDragon(dragon.duration);
        // A new bank can rise under a player, a monster or uncollected loot.
        // Leave the rest where they were. Never split an airborne rider from
        // the manta or dislodge a monster partway through a breach.
        for(int i=0;i<partySize();i++){
            if(nativeShore&&crossing.depth==2){
                constexpr V docks[]={{0,12},{-2.7f,11},{2.7f,11},{0,14}};
                party[i].p=mantaLanding(docks[i]);
                party[i].dir={0,-1};
                if(i<localPlayers){
                    manta[i].left=orrery.surf[i]=0;
                    auto& ps=player(i);
                    ps.jumpVelocity=ps.jumpHeight=ps.windup=ps.recovery=0;
                    ps.target=-1;ps.autoLocked=false;
                }
            }else if(!soaring(i))party[i].p=mantaLanding(party[i].p);
            else manta[i].landing=mantaLanding(manta[i].landing);
            if(i<localPlayers){
                auto& ps=player(i);
                ps.invulnerable=high(ps.invulnerable,nativeShore?5.f:1.6f);
                ps.wardWork=0;ps.wardTarget=0;
            }
        }
        for(auto& e:dead)if(e.hp>0&&!e.entrySlot)e.p=mantaLanding(e.p);
        if(!centaur.riding&&centaurVisible())centaur.parked=mantaLanding(centaur.parked);
        for(auto& call:calls)if(call.life>0)call.position=mantaLanding(call.position);
        for(auto& a:zones)if(a.life>0)a.p=mantaLanding(a.p);
        // Raising the dead requires sight of the remains, including a
        // companion whose resurrection window spans a change of terrain.
        for(auto& f:fallen)if(f.time>0)f.p=mantaLanding(f.p);
        for(auto& ally:lostGuardians)if(ally.call.code)ally.call.position=mantaLanding(ally.call.position);
        for(int i=0;i<shardPileCount;i++)shardPiles[i].p=mantaLanding(shardPiles[i].p);
        for(int i=0;i<shardPileCount;i+=ShardPageSize)markShardPage(i);
        // Native dial cooldowns carry across a crossing. In the browser
        // delay the next crest so nobody lands with a wave underfoot.
        if(nativeShore)return;
        auto& t=orrery;
        ++t.serial;t.time=-4.f;t.speed=low(13,8+.45f*(wave-1));
        // Preserve any earned chord. The interrupted crest counts as the
        // previous one only if somebody actually caught it.
        if(t.fired)t.lastPads=t.fired;
        t.crossed=t.fired=0;
        for(auto& result:t.outcome)result=0;
        for(auto& light:t.flash)light=0;
    }
