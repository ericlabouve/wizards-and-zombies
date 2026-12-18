// One compact record per defeated foe. The 180-second lifetime, 0.24-second
// minimum spawn interval and 44 active enemies bound outstanding piles below 896.
    static constexpr int MaxShardPiles=896, ShardPageSize=32, MotherPiles=5, FatherPiles=8;
    static constexpr float ShardLifetime=180.f;
    struct ShardPile {
        V p; float expires;
        // Preserve the named split-screen masks used by the native renderer.
        using Bits=unsigned short; // Each mask has at most 12 pickups.
        Bits mask,secondMask,orbMask,secondOrbMask,extraMask[2],extraOrbs[2];
        Bits& shards(int who){return who==0?mask:who==1?secondMask:extraMask[who-2];}
        Bits& orbs(int who){return who==0?orbMask:who==1?secondOrbMask:extraOrbs[who-2];}
        bool empty()const{
            return !(mask|secondMask|orbMask|secondOrbMask|extraMask[0]|extraMask[1]|extraOrbs[0]|extraOrbs[1]);
        }
    };
    ShardPile shardPiles[MaxShardPiles];
    int shardPileCount;
    unsigned shardRevision,shardPageRevision[MaxShardPiles/ShardPageSize],lootSeed;
    unsigned shardViewRevision[4];
    static constexpr V ShardOffsets[]={
        {0,0},{.23f,.06f},{-.12f,.2f},{-.19f,-.12f},{.09f,-.23f},{.40f,-.10f},
        {.29f,.32f},{-.10f,.42f},{-.41f,.16f},{-.36f,-.25f},{-.04f,-.43f},{.22f,-.37f}
    };
    // Nest the orbs between shards, within the same 0.55 m clearance.
    static constexpr V OrbOffsets[]={
        {.12f,.20f},{-.18f,.03f},{.20f,-.10f},{-.14f,-.30f},{.49f,.13f},{.10f,.48f},
        {-.30f,.36f},{-.51f,-.04f},{-.29f,-.43f},{.09f,-.52f},{.42f,-.31f},{-.01f,-.14f}
    };
    unsigned lootRoll(unsigned choices){
        // Independent stream so a loot roll cannot change the horde's AI or spawns.
        unsigned r,threshold=(0u-choices)%choices;
        do { lootSeed=lootSeed*1664525u+1013904223u;r=lootSeed^(lootSeed>>16); } while(r<threshold);
        return r%choices;
    }
    void markShardPage(int index,int who=-1){
        shardPageRevision[index/ShardPageSize]=++shardRevision;
        // Structural edits move or replace rows for everyone. A personal
        // pickup alone need not rebuild the other clients' instance buffers.
        if(who<0)for(auto& view:shardViewRevision)view=shardRevision;
        else shardViewRevision[who]=shardRevision;
    }
    void clearShardPiles(){
        for(int i=0;i<shardPileCount;i+=ShardPageSize)markShardPage(i);
        shardPileCount=0;
    }
    void dropLoot(V p,int count,bool includeShards,bool parentReward=false){
        const int limit=parentReward?MaxShardPiles:MaxShardPiles-MotherPiles-FatherPiles;
        if(count<=0||count>12||shardPileCount>=limit)return;
        markShardPage(shardPileCount);
        const auto mask=static_cast<ShardPile::Bits>((1u<<count)-1);
        auto& pile=shardPiles[shardPileCount++];
        pile={};pile.p=rimSafe(p,.7f);pile.expires=age+ShardLifetime;
        for(int who=0;who<localPlayers;who++){
            if(includeShards)pile.shards(who)=mask;
            pile.orbs(who)=mask;
        }
    }
    void dropShards(V p,int count,bool parentReward=false){
        dropLoot(p,count,true,parentReward);
    }
    void collectShards(){
        for(int i=0;i<shardPileCount;){
            auto& pile=shardPiles[i];
            if(age<pile.expires)for(int who=0;who<localPlayers;who++){
                const auto& lead=party[who];
                auto& ps=player(who);
                auto& mask=pile.shards(who);
                auto& orbs=pile.orbs(who);
                const V gap=lead.p-pile.p;
                const bool magnet=surfing(who)||(map==4&&dragonsSlain()==5);
                if(lead.hp<=0||gap.dot(gap)>=(magnet?12.25f:2.25f))continue;
                const float reachSq=magnet?9.f:.90f*.90f;
                const unsigned pendingBits=mask|(ps.castMana<ps.maxMana?orbs:0);
                if(!pendingBits||!clear(lead.p,pile.p,.02f))continue;
                const unsigned before=mask,beforeOrbs=orbs;
                for(int j=0;pendingBits>>j;++j){
                    const unsigned bit=1u<<j;
                    if(mask&bit){
                        const V delta=gap-ShardOffsets[j];
                        if(delta.dot(delta)<reachSq){++ps.mana;mask&=~bit;}
                    }
                    if((orbs&bit)&&ps.castMana<ps.maxMana){
                        const V delta=gap-OrbOffsets[j];
                        if(delta.dot(delta)<reachSq){
                            ps.castMana=low(ps.maxMana,ps.castMana+1);
                            orbs&=~bit;
                        }
                    }
                }
                if(mask!=before||orbs!=beforeOrbs)markShardPage(i,who);
            }
            if(age<pile.expires&&!pile.empty()){++i;continue;}
            --shardPileCount;
            markShardPage(i);markShardPage(shardPileCount);
            if(i!=shardPileCount)pile=shardPiles[shardPileCount];
        }
    }
