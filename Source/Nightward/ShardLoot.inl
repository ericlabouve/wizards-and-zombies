// One compact record per defeated foe. The 180-second lifetime, 0.24-second
// minimum spawn interval and 44 active enemies bound outstanding piles below 896.
    static constexpr int MaxShardPiles=896, ShardPageSize=32, MotherPiles=5, FatherPiles=8;
    static constexpr float ShardLifetime=180.f;
    struct ShardPile { V p; float expires; unsigned mask, secondMask, orbMask, secondOrbMask; };
    ShardPile shardPiles[MaxShardPiles];
    int shardPileCount;
    unsigned shardRevision,shardPageRevision[MaxShardPiles/ShardPageSize],lootSeed;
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
    void markShardPage(int index){shardPageRevision[index/ShardPageSize]=++shardRevision;}
    void clearShardPiles(){
        for(int i=0;i<shardPileCount;i+=ShardPageSize)markShardPage(i);
        shardPileCount=0;
    }
    void dropLoot(V p,int count,bool includeShards,bool parentReward=false){
        const int limit=parentReward?MaxShardPiles:MaxShardPiles-MotherPiles-FatherPiles;
        if(count<=0||count>12||shardPileCount>=limit)return;
        markShardPage(shardPileCount);
        const unsigned mask=(1u<<count)-1;
        const unsigned secondBits=localPlayers==2?mask:0;
        shardPiles[shardPileCount++]={p,age+ShardLifetime,includeShards?mask:0,
                                      includeShards?secondBits:0,mask,secondBits};
    }
    void dropShards(V p,int count,bool parentReward=false){
        dropLoot(p,count,true,parentReward);
    }
    void collectShards(){
        for(int i=0;i<shardPileCount;){
            auto& pile=shardPiles[i];
            if(age>=pile.expires)pile.mask=pile.secondMask=pile.orbMask=pile.secondOrbMask=0;
            else for(int who=0;who<localPlayers;who++){
                const auto& lead=party[who];
                auto& ps=player(who);
                unsigned& mask=who?pile.secondMask:pile.mask;
                unsigned& orbs=who?pile.secondOrbMask:pile.orbMask;
                const V gap=lead.p-pile.p;
                if(lead.hp<=0||gap.dot(gap)>=2.25f)continue;
                const unsigned pendingBits=mask|(ps.castMana<ps.maxMana?orbs:0);
                if(!pendingBits||!clear(lead.p,pile.p,.02f))continue;
                const unsigned before=mask,beforeOrbs=orbs;
                for(int j=0;pendingBits>>j;++j){
                    const unsigned bit=1u<<j;
                    if(mask&bit){
                        const V delta=gap-ShardOffsets[j];
                        if(delta.dot(delta)<.90f*.90f){++ps.mana;mask&=~bit;}
                    }
                    if((orbs&bit)&&ps.castMana<ps.maxMana){
                        const V delta=gap-OrbOffsets[j];
                        if(delta.dot(delta)<.90f*.90f){
                            ps.castMana=low(ps.maxMana,ps.castMana+1);
                            orbs&=~bit;
                        }
                    }
                }
                if(mask!=before||orbs!=beforeOrbs)markShardPage(i);
            }
            if(pile.mask||pile.secondMask||pile.orbMask||pile.secondOrbMask){++i;continue;}
            --shardPileCount;
            markShardPage(i);markShardPage(shardPileCount);
            if(i!=shardPileCount)pile=shardPiles[shardPileCount];
        }
    }
