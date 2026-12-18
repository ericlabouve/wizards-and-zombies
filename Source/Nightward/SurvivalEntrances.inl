// Included in Simulation. A recessed gallery belongs to the horde from its
// back wall through its sill. Its only opening toward players is the front.
    struct Entry {
        V sill, inward;
        int region;
        bool portal;
    };
    struct EntryWard { float hp,flash; };
    static constexpr int EntryCount=7;
    static constexpr Entry entries[5][EntryCount+1]={
        {
            {{-4.8f,-.9f},{1,0},-1,false},{{4.8f,11.9f},{-1,0},-1,false},
            {{-20.75f,-8.4f},{1,0},0,false},{{-20.75f,13},{1,0},2,false},
            {{20.75f,5},{-1,0},3,false},{{4.5f,20.75f},{0,-1},4,false},
            {{-20.5f,-17},{0,1},1,true}
        },{
            {{-8.6f,31},{1,0},-1,false},{{8.6f,26},{-1,0},-1,false},
            {{7,-32.75f},{0,1},0,false},{{-32.75f,14},{1,0},2,false},
            {{32.75f,14},{-1,0},3,false},{{8.65f,13},{-1,0},4,false},
            {{-32.75f,-9},{1,0},5,false},{{8,-8},{0,1},1,true}
        },{
            {{-5.8f,-4.7f},{1,0},-1,false},{{4.8f,1.8f},{-1,0},-1,false},
            {{-10,-20.75f},{0,1},0,false},{{-20.75f,2},{1,0},2,false},
            {{20.75f,10},{-1,0},3,false},{{-3,20.75f},{0,-1},4,false},
            {{20.5f,-18},{0,1},1,true}
        },{},{
            {{-6.75f,-3},{1,0},-1,false},{{8.55f,8},{-1,0},-1,false},
            {{-20.75f,0},{1,0},0,false},{{20.75f,6},{-1,0},1,false},
            {{-16,-20.75f},{0,1},2,false},{{16,-20.75f},{0,1},3,false},
            {{6,-20},{0,1},5,true}
        }
    };
    EntryWard entryWards[EntryCount+1];
    int entryColliderStart,arrivalSequence;
    int entryCount()const{return adventure?0:EntryCount+(map==1);}
    Entry entry(int i)const{
        if(i==entryCount()-1&&dragon.round)return {dragonSites[map][dragon.room].portal,{0,1},dragon.room,true};
        return entries[map][i];
    }
    bool entryActive(int i)const{
        if(i<0||i>=entryCount())return false;
        const int room=entry(i).region;
        return (room<0||(opened&(1<<room)))&&!(fearLair()&&room==dragonRegion(panicOrigin()));
    }
    static V entryPoint(const Entry& site,float depth,float lane){
        return site.sill+site.inward*depth+V{-site.inward.z,site.inward.x}*lane;
    }
    void addGalleryColliders(){
        entryColliderStart=activeMap.count;
        for(int i=0;i<entryCount();i++){
            const auto& site=entry(i);
            if(site.portal)continue;
            V center=entryPoint(site,-1.6f,0);
            activeMap.walls[activeMap.count++]={center.x,center.z,site.inward.x?3.2f:2.8f,site.inward.x?2.8f:3.2f,1.12f};
        }
    }
    V entryLootSpot(const Actor& enemy)const{
        if(enemy.entrySlot==0)return enemy.p;
        return entryPoint(entry(enemy.entrySlot-1),1.05f,enemy.entryLane);
    }
    bool visibleEnemy(V from,const Actor& e)const{
        if(e.pact)return false;
        if(!e.entrySlot)return clear(from,e.p);
        const int index=e.entrySlot-1;
        const Entry& site=entry(index);
        const float front=(from-site.sill).dot(site.inward);
        const float depth=(e.p-site.sill).dot(site.inward);
        if(depth<0){
            // Secondary effects already inside this gallery can spread there.
            const V side={-site.inward.z,site.inward.x};
            if(front<=0){
                if(front< -3.2f||absVal((from-site.sill).dot(side))>1.4f)return false;
            }else{
                const V crossing=from+(e.p-from)*(front/(front-depth));
                if(absVal((crossing-site.sill).dot(side))>1.4f)return false;
            }
        }
        return clear(from,e.p,.04f,entryColliderStart+index);
    }
    int aimedEntry(int who=0)const{
        const auto& player=party[who];
        // Use must follow the rescue prompt even while facing a gallery.
        if(player.hp<=0||soaring(who)||reviveTarget(who)>=0)return -1;
        for(int i=0;i<entryCount();i++){
            const auto& site=entry(i);
            if(site.portal||!entryActive(i))continue;
            V gap=player.p-site.sill;
            const float front=gap.dot(site.inward);
            if(front<.1f||front>2.85f||absVal(gap.x*site.inward.z-gap.z*site.inward.x)>1.55f)continue;
            if(player.dir.dot(site.inward)>-.48f||!clear(player.p,entryPoint(site,.35f,0),.03f))continue;
            return i;
        }
        return -1;
    }
    int wardSite(int who=0)const{
        const int site=aimedEntry(who);
        return site>=0&&entryWards[site].hp<=0?site:-1;
    }
    void workOnWard(float dt,bool held,int who=0){
        auto& ps=player(who);
        const int site=held?wardSite(who):-1;
        if(site<0||ps.wardTarget!=site+1)ps.wardWork=0;
        ps.wardTarget=site+1;
        if(site<0)return;
        ps.wardWork+=dt/3.5f;
        if(ps.wardWork<.99999f)return;
        entryWards[site]={1,1};ps.wardWork=0;ps.wardTarget=0;
        for(auto& e:dead)if(e.hp>0&&e.entrySlot==site+1&&e.entryPhase==3){
            e.entryPhase=2;e.entryT=e.entryLift=0;
            e.p=entryPoint(entry(site),-.48f,e.entryLane);
        }
    }
    bool spawnAtEntry(int index,int kind,int column,float lead){
        const auto& site=entry(index);
        if(!entryActive(index))return false;
        if(site.portal)return addDead(site.sill,kind)!=nullptr;
        // Three shoulder-width lanes allow multiple bodies to reach one sill.
        const float lane=(column%3-1)*.76f+(int(roll(21))-10)*.011f;
        Actor* enemy=addDead(entryPoint(site,-2.68f+2.2f*lead,lane),kind);
        if(!enemy)return false;
        enemy->entrySlot=index+1;enemy->entryPhase=1;enemy->entryT=lead;
        enemy->entryLane=lane;enemy->dir=site.inward;enemy->moving=.8f;
        return true;
    }
    bool spawnSurvivorWaveEnemy(int kind){
        int available[EntryCount+1],count=0;
        for(int i=0;i<entryCount();i++)if(entryActive(i))available[count++]=i;
        if(!count)return false;
        // Keep one body per shoulder-width lane until it lands. When a ward
        // holds a full rank, the remaining wave waits or uses another route.
        unsigned occupied[EntryCount+1]={};
        for(const auto& e:dead)if(e.hp>0&&e.entrySlot){
            const int column=e.entryLane<-.38f?0:e.entryLane>.38f?2:1;
            occupied[e.entrySlot-1]|=1u<<column;
        }
        // Prefer the far rim on the salt moon. Keep all usable gates as a
        // fallback if the far lanes are occupied or the party is dispersed.
        const int first=roll(count);
        if(nativeShore&&onStrand()){
            for(int n=0;n<count;n++){
                const int index=available[(first+n)%count];
                const V sill=entry(index).sill;
                bool nearby=false;
                for(int who=0;who<localPlayers;who++){
                    const V d=party[who].p-sill;
                    if(party[who].hp>0&&d.dot(d)<81.f)nearby=true;
                }
                if(!nearby&&occupied[index]!=7){
                    available[0]=index;
                    count=1;
                    break;
                }
            }
        }
        for(int n=0;n<count;n++){
            const int index=available[(first+n)%count];
            for(int k=0;k<3;k++){
                const int column=(arrivalSequence+k)%3;
                if(occupied[index]&(1u<<column))continue;
                ++arrivalSequence;
                return spawnAtEntry(index,kind,column,.02f*roll(9));
            }
        }
        return false;
    }
    void retreatEntry(Actor& e,float dt){
        // Run back down the gallery. Requeue instead of awarding a kill or
        // leaving a frightened enemy behind a sealed-off sill indefinitely.
        const Entry site=entry(e.entrySlot-1);
        const float depth=(e.p-site.sill).dot(site.inward)-5*dt;
        e.dir=site.inward*-1;e.moving=1;
        e.p=entryPoint(site,depth,e.entryLane);
        e.entryLift=clamp((depth+.48f)*2,0,1)*clamp((1.05f-depth)*2,0,1)*1.12f;
        if(depth<=-3.f){
            for(int i=0;i<localPlayers;i++)if(player(i).target==int(&e-dead)){
                player(i).target=-1;player(i).autoLocked=false;
            }
            e={};--living;++pending;
        }
    }
    void advanceEntry(Actor& e,float dt){
        const int index=e.entrySlot-1;
        const auto& site=entry(index);
        auto& wall=entryWards[index];
        if(e.entryPhase==1){
            e.entryT=low(1,e.entryT+dt*clamp(e.speed,.7f,3.6f)/2.2f);
            e.p=entryPoint(site,-2.68f+2.2f*e.entryT,e.entryLane);e.moving=.8f;
            if(e.entryT>=1){e.entryPhase=wall.hp>0?2:3;e.entryT=0;}
        }else if(e.entryPhase==2){
            if(wall.hp<=0){e.entryPhase=3;e.entryT=0;return;}
            e.entryT+=dt*(e.type==2?.74f:.92f)*e.mind.gait;
            if(e.entryT>=1){
                e.entryT-=1;wall.hp=decay(wall.hp,e.type==2?.23f:.095f);
                wall.flash=1;e.casting=.28f;
            }
        }else{
            e.entryT=low(1,e.entryT+dt/(e.type==2?1.68f:1.38f));
            const float t=e.entryT;
            const float across=t*t*(3-2*t);
            e.p=entryPoint(site,-.48f+1.53f*across,e.entryLane);
            const float rise=clamp(t/.45f,0,1),fall=clamp((1-t)/.44f,0,1);
            const float h=low(rise,fall);
            e.entryLift=1.12f*h*h*(3-2*h);e.moving=.45f;
            if(t>=1){e.entryLift=e.entryT=0;e.entryPhase=e.entrySlot=0;e.mind.check=0;}
        }
    }
