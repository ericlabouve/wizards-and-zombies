// A full party travels together. The world stops for the two falls, and
// the new collision map becomes live on exactly the same tick for all seats.
    struct Crossing {int depth,destination;float left;} crossing;
    static constexpr float FallDuration=5.2f;
    bool descending()const{return map==4&&crossing.left>0;}
    void openDepth(int next){
        if(map!=4||training||crossing.depth>=next||descending())return;
        crossing.destination=next;
        crossing.left=FallDuration;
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
    void rebuildShore(){
        int count=0;
        for(int i=0;i<activeMap.count;i++){
            const auto& b=tideLines[i];
            if(crossing.depth>=b.depth&&(opened&b.mask)==b.mask)continue;
            activeMap.walls[count++]=activeMap.walls[i];
        }
        const auto& banks=tideBanks[crossing.depth];
        for(int i=0;i<banks.count;i++)activeMap.walls[count++]=banks.ledge[i];
        activeMap.count=count;
    }
    bool nextTwinReveal()const{return crossing.depth==2&&dragon.round==3&&dragon.state==11;}
    void arriveBelow(){
        crossing.depth=crossing.destination;
        // The last shell shatters, removing any seals the party left intact.
        if(crossing.depth==2)opened=63;
        rebuildMap();
        // The spiral fall already supplies the pause before the twins.
        // Cut straight to their arrival while preserving the landing event.
        if(nextTwinReveal())advanceDragon(dragon.duration);
        // A new bank can rise under a player, a monster or uncollected loot.
        // Leave the rest where they were. Never split an airborne rider from
        // the manta or dislodge a monster partway through a breach.
        for(int i=0;i<partySize();i++){
            if(!soaring(i))party[i].p=mantaLanding(party[i].p);
            else manta[i].landing=mantaLanding(manta[i].landing);
            if(i<localPlayers){
                auto& ps=player(i);
                ps.invulnerable=high(ps.invulnerable,1.6f);
                ps.wardWork=0;ps.wardTarget=0;
            }
        }
        for(auto& e:dead)if(e.hp>0&&!e.entrySlot)e.p=mantaLanding(e.p);
        if(!centaur.riding&&centaurVisible())centaur.parked=mantaLanding(centaur.parked);
        for(auto& call:calls)if(call.life>0)call.position=mantaLanding(call.position);
        for(auto& a:zones)if(a.life>0)a.p=mantaLanding(a.p);
        for(int i=0;i<shardPileCount;i++)shardPiles[i].p=mantaLanding(shardPiles[i].p);
        for(int i=0;i<shardPileCount;i+=ShardPageSize)markShardPage(i);
        // Delay the next crest so nobody lands with a wave underfoot.
        auto& t=orrery;
        ++t.serial;t.time=-4;t.speed=low(13,8+.45f*(wave-1));
        // Preserve any earned chord. The interrupted crest counts as the
        // previous one only if somebody actually caught it.
        if(t.fired)t.lastPads=t.fired;
        t.crossed=t.fired=0;
        for(auto& result:t.outcome)result=0;
        for(auto& light:t.flash)light=0;
    }
