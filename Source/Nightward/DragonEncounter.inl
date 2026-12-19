// Included in Simulation. Coordinates and attack lengths are metres.
    struct Dragon {
        V p, dir, aim, lair;
        int state, volley, room, round, returnWave, lootCount, lootLanded;
        float hp, maxHp, phase, range, hurt, breathLength;
        float elapsed, duration, biteTimer, poise, hex, amp, staggerGrace;
        float scale, power, height, clawRest, walked, walkSpeed;
        V waypoint, routeGoal, origin, landing, bank;
        float passRest;
        int passes, swipes;
        bool passAfterFlame;
        int routeMask;
    } dragon;
    struct DragonSite {V nest,portal;};
    // Both footprints are clear of masonry, unopened seals and the zombie galleries.
    static constexpr DragonSite dragonSites[5][6]={
        {{{16.5f,-8.5f},{19.5f,-7.5f}},{{-17,-19},{-20.5f,-17}},{{-15.5f,3},{-18,5}},
         {{14.5f,3.5f},{16.5f,1}},{{-5,19},{-1.5f,17}}},
        {{{0,-26},{4,-26}},{{0,-2},{8,-8}},{{-24,13},{-28,13}},
         {{23,19},{27,19}},{{0,16},{4,16}},{{-23,-8},{-19,-7}}},
        {{{-1.5f,-18.5f},{2.5f,-18.5f}},{{17,-19},{20.5f,-18}},{{-15.5f,-1.5f},{-19,-3}},
         {{12.5f,11.5f},{12.5f,15.5f}},{{-14,19},{-18,19}}},
        {},
        {{{-16,5},{-20,9}},{{16,1},{20,10}},{{-16,-15},{-20,-19}},
         {{16,-15},{20,-19}},{{0,19},{-5,21}},{{0,-16},{6,-20}}}
    };
    void placeDragon(int round,int room){
        constexpr float powers[]={1,1.5f,2.25f,4.5f,6.75f,8.f};
        constexpr float health[]={1460,1650,1380,0,1600},ranges[]={14,10.5f,12,0,15};
        dragon={};dragon.round=round;dragon.room=room;
        dragon.power=powers[round-1];dragon.scale=round==5?3.f:round==4?2.f:1.f;
        dragon.p=dragon.lair=dragonSites[map][room].nest;
        dragon.dir=dragon.aim={0,1};
        dragon.maxHp=dragon.hp=3*health[map]*dragon.power;
        dragon.range=ranges[map]*dragonPace();
        if(map==4)summonCourt();
    }
    float dragonPace()const{return dragon.round==5?1.5f:1.f;}
    // The first two defeats count even though the guardian escapes.
    int dragonsSlain()const{return adventure||!dragon.round?0:dragon.round-(dragon.hp>0);}
    void resetDragon(){
        // Only the first encounter is tied to the most expensive seal.
        const auto& seals=arena().seals;
        int room=0;
        for(int i=1;i<arena().roomCount;i++)if(seals[i].cost>seals[room].cost)room=i;
        placeDragon(1,room);
    }
    bool inLair(V p)const{
        if(map==4)return (opened&(1<<dragon.room))&&shoreRoom(p)==dragon.room;
        const auto& room=arena().regions[dragon.room];
        return (opened&(1<<dragon.room))&&absVal(p.x-room.x)<=room.w*.5f&&absVal(p.z-room.z)<=room.d*.5f;
    }
    void discoverDragon(){
        if(!dragon.state&&(opened&(1<<dragon.room)))dragonPhase(1,nativeShore?5.f:3.f);
    }
    void relocateDragon(){
        int options[5],count=0;
        for(int room=0;room<arena().roomCount;room++)if(room!=dragon.room&&!(opened&(1<<room)))options[count++]=room;
        if(!count)for(int room=0;room<arena().roomCount;room++)if(room!=dragon.room)options[count++]=room;
        const int room=options[roll(count)];
        placeDragon(dragon.round+1,room);
        emit(DragonRelocated,0,dragon.lair,{},float(dragon.round),room);
        discoverDragon();
    }
    V parentLanding(V fallen,float clearance)const{
        if(clear(fallen,fallen,clearance))return fallen;
        constexpr V directions[]={{1,0},{-1,0},{0,1},{0,-1},{.7071f,.7071f},{-.7071f,.7071f},
                                   {.7071f,-.7071f},{-.7071f,-.7071f}};
        for(float radius=1;radius<=5;radius+=1){
            for(V dir:directions){
                V point=fallen+dir*radius;
                if(inBounds(point)&&accessible(point)&&clear(fallen,point,.42f)&&clear(point,point,clearance))return point;
            }
        }
        return fallen;
    }
    bool hordeFleeing()const{
        return !nativeShore&&!adventure&&((dragon.state==11&&dragon.round==4)||(dragon.state==12&&dragon.round==5));
    }
    bool hordeFrozen()const{return daybreakScene()||(!adventure&&(dragon.state==11||dragon.state==12)&&!hordeFleeing());}
    bool fearLair()const{return hordeFleeing();}
    V panicOrigin()const{return map==1?ventCenter:dragon.p;}
    int dragonRegion(V p)const{
        if(map==4)return shoreRoom(p);
        for(int i=0;i<arena().roomCount;i++){
            const auto& r=arena().regions[i];
            if(absVal(p.x-r.x)<=r.w*.5f&&absVal(p.z-r.z)<=r.d*.5f)return i;
        }
        return -1;
    }
    bool fearedRoom(V p)const{return dragonRegion(p)==dragonRegion(panicOrigin());}
    bool dragonTarget()const{return (dragon.state>=3&&dragon.state<=6)||(!adventure&&(dragon.state==13||dragon.state==14));}
    static constexpr float TakeoffSeconds=2.8f;
    float departureHeight(float t)const{
        const float u=clamp(t/TakeoffSeconds,0,1);
        return 55*u*u;
    }
    float shardReleaseTime(int j)const{return .12f+j*.095f;}
    float shardFallTime(int j)const{
        return squareRoot(2.f*(departureHeight(shardReleaseTime(j))+1.7f)/9.8f);
    }
    // A roaming dragon can fall beside a wall. Keep every shard and its
    // companion mana orb on reachable ground, including the airborne arc.
    V dragonLootSpot(V offset)const{
        V point=dragon.p+offset;
        while(offset.dot(offset)>.001f){
            if(inBounds(point)&&accessible(point)&&clear(dragon.p,point,.55f))return point;
            offset=offset*.5f;
            point=dragon.p+offset;
        }
        return dragon.p;
    }
    V shardLanding(int j)const{return dragonLootSpot(ShardOffsets[j]*2.f);}
    bool flyingShard(int j,V& ground,float& height)const{
        if(dragon.state!=9||j<dragon.lootLanded||j>=dragon.lootCount)return false;
        const float launch=shardReleaseTime(j),t=dragon.elapsed-launch,flight=shardFallTime(j);
        if(t<0||t>=flight)return false;
        ground=dragon.p+(shardLanding(j)-dragon.p)*(t/flight);
        height=1.7f+departureHeight(launch)-4.9f*t*t;
        return true;
    }
    V targetPoint(int id)const{return id>MaxDead?trees[id-FirstKeeper].p:id==MaxDead?dragon.p:dead[id].p;}
    bool targetAlive(int id)const{return id>MaxDead?treeTarget(id):id==MaxDead?dragonTarget():id>=0&&dead[id].hp>0&&!dead[id].pact;}
    void dragonPhase(int state,float duration){
        dragon.state=state;dragon.elapsed=dragon.phase=dragon.walkSpeed=0;dragon.duration=duration;
    }
    void faceHuman(){
        dragon.dir=(party[closestHuman(dragon.p)].p-dragon.p).unit();
        if(dragon.dir.dot(dragon.dir)<.5f)dragon.dir={0,1};
        dragon.aim=dragon.dir;
    }
    void wakeDragon(){
        faceHuman();
        dragonPhase(2,nativeShore?5.5f:map==4?5.f:1.65f);emit(DragonWake,0,dragon.p,{},dragon.duration,map);
    }
    void dropParentReward(){
        // Bring clusters near walls closer to the dragon's feet so even
        // the outermost shard is reachable.
        constexpr V mother[MotherPiles]={{0,1.5f},{1.43f,.46f},{.88f,-1.21f},
                                         {-.88f,-1.21f},{-1.43f,.46f}};
        constexpr V father[FatherPiles]={{0,2.25f},{1.59f,1.59f},{2.25f,0},{1.59f,-1.59f},
                                         {0,-2.25f},{-1.59f,-1.59f},{-2.25f,0},{-1.59f,1.59f}};
        const int piles=dragon.round==5?FatherPiles:MotherPiles;
        for(int i=0;i<piles;i++){
            V offset=dragon.round==5?father[i]:mother[i];
            const int count=dragon.lootCount/piles+(i<dragon.lootCount%piles);
            dropShards(dragonLootSpot(offset),count,true);
        }
    }
    // Boss milestones keep the last two God Mode tiers reachable in a
    // typical 15-wave dragon run despite geometric XP costs. Apply the
    // normal reward first, then only the shortfall to each wizard's floor.
    void grantDragonVictoryXP(){
        constexpr int levels[]={6,10,13,17,19,20};
        const int stage=dragon.round-1;
        if(stage<0||stage>=6)return;
        const int reward=250<<stage;
        const int minimum=totalXPForLevel(levels[stage]);
        for(int who=0;who<localPlayers;who++){
            const int gap=minimum-player(who).xp;
            grantPlayerXP(gap>reward?gap:reward,who);
        }
    }
    void damageDragon(float base,bool personal,int owner=0,int slot=-1,bool moon=false,int parts=0){
        if(!dragonTarget()||reflectSpell(owner,slot,base))return;
        float amount=base*(personal?player(owner).powerScale:1)*(dragon.hex>0?dragon.amp:1);
        const bool paired=nativeShore&&twinsApart();
        const V struck=paired&&moon?court.twin:dragon.p;
        if(nativeShore&&personal&&amount>0&&owner>=0&&owner<localPlayers)
            amount=guardianStrike(owner,struck,amount,moon,parts);
        if(paired)strikeRay(amount,moon);
        else{
            dragon.hp=high(0,dragon.hp-amount);
            if(nativeShore&&court.moonOnly)court.moonHp=dragon.hp;
        }
        dragon.hurt=.22f;
        if(personal||eventCount<MaxEvents/3)emit(DragonHit,owner,struck,{},amount,map);
        if(dragon.hp>0)return;
        if(adventure&&duelPhase==0){beginPotion();return;}
        if(adventure)grantXP(240);else grantDragonVictoryXP();
        for(int i=0;i<localPlayers;i++){
            player(i).forgetMarks(255ULL<<MaxDead);
            if(player(i).target==MaxDead)player(i).target=-1;
        }
        if(adventure){for(int i=0;i<localPlayers;i++)player(i).mana+=650;beginEscape();return;}
        if(map==4&&dragon.round==6){
            dragonPhase(7,4.6f);
            emit(DragonSlain,0,dragon.p,{},0,map);
            return;
        }
        dragon.lootCount=dragon.round==5?75+int(lootRoll(16)):
                         dragon.round==4?50+int(lootRoll(11)):10+int(lootRoll(3));
        if(dragon.round<3){
            dragon.returnWave=wave+1;
            dragonPhase(9,map==4?4.6f:TakeoffSeconds);
            emit(DragonFled,0,dragon.p,{},float(dragon.lootCount),map);
        }else{
            const bool dawn=map==4&&dragon.round==5;
            dragonPhase(7,dawn?DaybreakSeconds:map==4?4.6f:2.1f);
            // Hold the final shower until the shared view returns to play.
            if(dragon.round<4)dropShards(dragon.p,dragon.lootCount);
            else if(!dawn)dropParentReward();
            emit(DragonSlain,0,dragon.p,{},float(dragon.lootCount),map);
        }
    }
    void damageTarget(int id,float amount,bool personal,int owner=0){
        if(id>MaxDead)damageTree(id,amount,personal,owner);
        else if(id==MaxDead)damageDragon(amount,personal,owner);
        else damage(dead[id],amount,personal,owner);
    }
    float fireLength(V mouth,V dir)const{
        if(!clear(dragon.p,mouth,.04f))return 0;
        float end=dragon.range;
        // Slab intersection against every wall, including unopened gates.
        for(int i=0;i<arena().count;i++){
            auto& w=arena().walls[i];
            float enter=0,leave=end;
            auto axis=[&](float at,float vel,float center,float half){
                if(absVal(vel)<.0001f)return absVal(at-center)<=half;
                float a=(center-half-at)/vel,b=(center+half-at)/vel;
                enter=high(enter,low(a,b));leave=low(leave,high(a,b));return enter<=leave;
            };
            if(axis(mouth.x,dir.x,w.x,w.w*.5f)&&axis(mouth.z,dir.z,w.z,w.d*.5f))end=low(end,enter);
        }
        for(int i=0;i<2;i++){
            float d=i?dir.z:dir.x, pos=i?mouth.z:mouth.x;
            if(absVal(d)>.0001f)end=low(end,((d>0?mapLimit()+.5f:-mapLimit()-.5f)-pos)/d);
        }
        return high(0,end-.06f);
    }
    // Keep warning geometry and hit tests on the same units. These describe
    // attack shapes before protection, invulnerability and counter windows.
    static constexpr float TailContact=.58f,ClawContact=.55f,BiteCadence=.48f;
    static constexpr float TailRadius=8.5f,ClawBack=.5f,FireFringe=.35f;
    V fireMouth()const{return dragon.p+dragon.aim*(2.2f*dragon.scale);}
    float fireHalfWidth(float along)const{return .93f*dragon.scale+.23f*along;}
    float biteRadius()const{return 2.05f*dragonPace();}
    float clawRadius()const{return 4.9f*dragonPace();}
    bool inDragonBite(V p)const{
        return (p-dragon.p).length()<biteRadius()&&clear(dragon.p,p);
    }
    bool inDragonTail(V p)const{
        return (p-dragon.p).length()<=TailRadius&&clear(dragon.p,p,.04f);
    }
    bool inDragonClaw(V p)const{
        const V gap=p-dragon.p;
        return gap.length()<=clawRadius()&&gap.dot(dragon.aim)>-ClawBack&&clear(dragon.p,p,.03f);
    }
    bool inFire(V p)const{
        const V mouth=fireMouth(), d=p-mouth;
        const float along=d.dot(dragon.aim);
        if(along<-FireFringe||along>dragon.breathLength+FireFringe||dragon.breathLength<.05f)return false;
        const float side=absVal(d.x*dragon.aim.z-d.z*dragon.aim.x);
        return side<=fireHalfWidth(along)&&clear(dragon.p,p,.015f)&&clear(mouth,p,.015f);
    }
    void startInhale(){
        dragon.aim=dragon.dir;dragon.breathLength=fireLength(fireMouth(),dragon.aim);
        constexpr float cue[]={1.5f,1.05f,1.3f,0,1.4f};
        dragonPhase(4,dragon.round==5?.8f:cue[map]);emit(DragonInhale,0,dragon.p,dragon.aim,dragon.duration,map);
    }
    // The party paths hug obstacles at wizard shoulder width. A dragon
    // needs wider turns, even when the rider it follows cuts a corner.
    static constexpr float DragonRadius=1.15f;
    V dragonWaypoint(V goal,float stop){
        const float engage=map==4?courtRange()-.1f:dragon.range+1.5f;
        auto approach=[&](V from){
            V gap=goal-from;
            return from+gap.unit()*high(0,gap.length()-stop);
        };
        V direct=approach(dragon.p);
        if(clear(dragon.p,goal)){
            // When already in range, close only as far as the space allows.
            if((goal-dragon.p).length()<=engage){
                while((direct-dragon.p).length()>.001f&&!clear(dragon.p,direct,DragonRadius))
                    direct=(dragon.p+direct)*.5f;
            }
            if(clear(dragon.p,direct,DragonRadius)){
                dragon.routeMask=-1;
                return direct;
            }
        }
        if(dragon.routeMask==opened&&(goal-dragon.routeGoal).length()<1.5f&&
           (dragon.waypoint-dragon.p).length()>.06f)return dragon.waypoint;

        // A* on expanded wall corners. Cache the next waypoint until a
        // gate opens, the target moves substantially, or we round the bend.
        struct Node {V p,first;float cost,left;};
        Node nodes[maxCorners()];
        int count=0;
        for(int i=0;i<arena().count;i++){
            const auto& w=arena().walls[i];
            for(int j=0;j<4;j++){
                const V p={w.x+(j&1?1:-1)*(w.w*.5f+DragonRadius+.10f),
                           w.z+(j&2?1:-1)*(w.d*.5f+DragonRadius+.10f)};
                if(inBounds(p)&&accessible(p)&&clear(p,p,DragonRadius))
                    nodes[count++]={p,p,1e6f,(p-goal).length()};
            }
        }
        Node current={dragon.p,dragon.p,0,(goal-dragon.p).length()};
        V first=dragon.p;
        float nearest=current.left;
        for(;;){
            if(current.left<nearest){first=current.first;nearest=current.left;}
            if(clear(current.p,goal)&&(current.left<=engage||
               clear(current.p,approach(current.p),DragonRadius))){
                first=current.first;break;
            }
            int next=-1;
            float best=1e6f;
            for(int j=0;j<count;j++){
                auto& node=nodes[j];
                if(node.cost<0)continue;
                float cost=current.cost+(current.p-node.p).length();
                if(cost<node.cost&&clear(current.p,node.p,DragonRadius)){
                    node.cost=cost;node.first=current.cost>0?current.first:node.p;
                }
                if(node.cost+node.left<best){best=node.cost+node.left;next=j;}
            }
            if(next<0)break;
            current=nodes[next];nodes[next].cost=-1;
        }
        dragon.routeMask=opened;dragon.routeGoal=goal;
        return dragon.waypoint=first;
    }
    bool volcanoMovie()const{return map==1&&(dragon.state==11||dragon.state==12);}
    void evacuateSummit(float dt){
        // Everyone gets clear of the vent before control returns. Keep
        // players beyond the rim in their own rooms, including a downed duo.
        const V vent=dragonSites[1][1].nest;
        for(int i=0;i<partySize();i++){
            Actor& a=party[i];
            if(a.hp<=0)continue;
            const V delta=a.p-vent;
            const float distance=delta.length();
            V escape=distance<.1f?bearings[i*3]:delta.unit();
            float step=low(high(0,9.5f-distance),dt*(mounted(i)?9.f:5.5f));
            if(hordeFleeing()){
                // Head for the nearest unlocked throat. Aim inside its mouth
                // before crossing so even a mounted rider clears the pillars.
                const auto& ring=arena().seals[1];
                float best=1e6f;
                step=0;
                for(int j=0;j<ring.count;j++){
                    if(sealed(1,j))continue;
                    const auto& hole=ring.holes[j];
                    const V sill={hole.x,hole.z};
                    const V out=hole.vertical?V{hole.x<0?-1.f:1.f,0}:V{0,hole.z<0?-1.f:1.f};
                    const V gap=sill-a.p;
                    const float length=gap.length();
                    if(length>=best||(dragonRegion(a.p)!=1&&length>2.f))continue;
                    const float side=absVal(hole.vertical?gap.z:gap.x);
                    const V path=side>hole.w*.5f-1.3f?gap-out*1.6f:gap+out*2.2f;
                    best=length;escape=path.unit();
                    step=low(path.length(),dt*(mounted(i)?10.f:7.8f));
                }
            }
            const V old=a.p;
            a.p=slide(old,escape*step,mounted(i)?MountedRadius:.41f);
            a.moving=(a.p-old).length()>.001f?1.f:0.f;
            a.dir=a.moving?escape:escape*-1;
            a.casting=0;
            if(i<localPlayers){
                auto& ps=player(i);
                ps.windup=ps.recovery=ps.jumpHeight=ps.jumpVelocity=0;
                ps.target=-1;ps.autoLocked=false;
            }
        }
        if(hordeFleeing()){
            for(auto& e:dead)if(e.hp>0)fleeDragon(e,dt);
        }
    }
    // Fly a curved pass to a clear flank. Sample the full arc so a sweep
    // can't cut across a sealed door or land in the broken caldera.
    bool launchPass(V goal){
        V from=dragon.p, forward=(goal-from).unit(), side={-forward.z,forward.x};
        for(int i=0;i<6;i++){
            const float sign=((dragon.passes+i)%2)?-1.f:1.f;
            V end=i<4?goal+side*(sign*(i<2?8.8f:4.3f)):dragonWaypoint(goal,4);
            end=rimSafe(end,1.4f);
            const float length=(end-from).length();
            if(length<2.5f||!inBounds(end)||!accessible(end))continue;
            const V bow=side*(i<4?sign*3.5f:0);
            V prev=from;
            bool ok=true;
            for(int j=1;j<=10;j++){
                const float t=j*.1f;
                const V next=from+(end-from)*t+bow*(4*t*(1-t));
                if(!inBounds(next)||!clear(prev,next,.8f)){ok=false;break;}
                prev=next;
            }
            if(!ok)continue;
            dragon.origin=from;dragon.landing=end;dragon.bank=bow;
            dragon.passAfterFlame=false;dragon.passes++;dragon.passRest=4.6f;
            dragonPhase(15,clamp(length/18,.72f,2.f));
            return true;
        }
        dragon.passRest=.65f;
        return false;
    }
    void advanceDragon(float dt){
        dragon.passRest=decay(dragon.passRest,dt);
        if(dragon.state==0||dragon.state==8||dragon.state==10)return;
        dragon.hurt=decay(dragon.hurt,dt);dragon.hex=decay(dragon.hex,dt);
        dragon.staggerGrace=decay(dragon.staggerGrace,dt);
        if(nativeShore&&dragonTarget()&&court.staggerLeft>0){
            court.staggerLeft=decay(court.staggerLeft,dt);
            return;
        }
        const float remaining=dragon.duration-dragon.elapsed;
        dragon.elapsed+=dt;dragon.phase=clamp(dragon.elapsed/dragon.duration,0,1);
        if(dragon.state==1){if(dragon.phase>=1)wakeDragon();return;}
        if(dragon.state==9){
            dragon.height=departureHeight(map==4?dragon.phase*TakeoffSeconds:dragon.elapsed);
            while(dragon.lootLanded<dragon.lootCount){
                const int j=dragon.lootLanded;
                if(dragon.elapsed<shardReleaseTime(j)+shardFallTime(j))break;
                dropShards(shardLanding(j),1);++dragon.lootLanded;
            }
            if(dragon.phase>=1){
                dragonPhase(10,1);
                if(map==4&&dragon.round==1)openDepth(1);
                if(wave>=dragon.returnWave)relocateDragon();
            }
            return;
        }
        if(dragon.state==11){
            if(dragon.phase>=1){
                const int next=dragon.round+1;
                const V landing=map==4?dragonSites[4][5].nest:map==1?dragonSites[1][1].nest:parentLanding(dragon.p,next==5?3.3f:2.2f);
                placeDragon(next,map==4?5:map==1?1:dragon.room);dragon.p=landing;
                if(nativeShore)skyArrival();
                if(next==5&&map!=4)faceHuman();
                if(map==1){
                    dragon.dir=dragon.aim={0,1};
                    if(next==5)collapseSummit();
                    dragonPhase(12,3.6f);dragon.height=-6.f*dragon.scale;
                }else{dragonPhase(12,3.f);dragon.height=42;}
                emit(MotherArrival,0,dragon.p,{},dragon.duration,map);
            }
            return;
        }
        if(dragon.state==12){
            if(map==1){
                const float rise=clamp((dragon.phase-.11f)/.32f,0,1);
                const float fall=clamp((dragon.phase-.43f)/.57f,0,1);
                if(dragon.round==5)dragon.p.z=-2.f+7.6f*fall*fall*(3-2*fall);
                dragon.height=dragon.scale*(-6.f+8.6f*rise*rise*(3-2*rise)-2.6f*fall*fall);
            }else{const float u=1-dragon.phase;dragon.height=42*u*u;}
            if(dragon.phase>=1){
                emit(MotherLanded,0,dragon.p,{},1,map);
                wakeDragon();
            }
            return;
        }
        if(map==4&&dragon.state>=2&&dragon.state<=6){tickCourt(dt);return;}
        if(dragon.state==15){
            const float t=dragon.phase,arc=4*t*(1-t);
            dragon.p=dragon.origin+(dragon.landing-dragon.origin)*t+dragon.bank*arc;
            dragon.height=arc*5.2f;
            dragon.dir=(dragon.landing-dragon.origin+dragon.bank*(4-8*t)).unit();
            if(t>.66f)dragon.dir=(dragon.dir*(1-t)+(party[closestHuman(dragon.p)].p-dragon.p).unit()*(t-.66f)).unit();
            if(t>=1){dragon.p=dragon.landing;faceHuman();dragonPhase(3,.16f);}
            return;
        }
        if(dragon.state==14){
            if(!dragon.volley&&dragon.phase>=TailContact){
                dragon.volley=1;
                for(int i=0;i<partySize();i++)
                    if(inDragonTail(party[i].p))
                        knockAway(i,dragon.p,9.f*dragon.power,3.6f);
            }
            if(dragon.phase>=1){dragon.clawRest=.4f;dragonPhase(3,.28f);}
            return;
        }
        if(dragon.state==13){
            if(!dragon.volley&&dragon.phase>=ClawContact){
                dragon.volley=1;
                for(int i=0;i<partySize();++i){
                    const Actor& ally=party[i];
                    if(ally.hp>0&&inDragonClaw(ally.p))
                        wound(i,dragon.p,14.f*dragon.power);
                }
            }
            if(dragon.phase>=1){dragon.clawRest=dragon.round==5?.3f:2.25f;dragonPhase(3,.48f/dragonPace());}
            return;
        }
        if(dragon.state==3){
            const int prey=closestHuman(dragon.p);
            V to=party[prey].p-dragon.p;float dist=to.length();
            if(dist>.01f)dragon.dir=to*(1/dist);
            const bool visible=clear(dragon.p,party[prey].p);
            dragon.clawRest=decay(dragon.clawRest,dt);
            const bool father=dragon.round==5;
            if(father&&dragon.phase>=1&&dragon.passRest<=0&&(dist>dragon.range+1.75f||!visible||dragon.swipes>=2||dragon.passAfterFlame)&&launchPass(party[prey].p))return;
            if(dragon.round>=4&&dragon.phase>=1&&visible&&dist<(father?6.4f:4.55f*dragonPace())&&dragon.clawRest<=0){
                const bool whip=father&&(dragon.swipes++%2==1);
                dragon.aim=dragon.dir;dragon.volley=0;dragonPhase(whip?14:13,whip?1.32f:father?.88f:1.15f);
                emit(DragonClaw,0,dragon.p,dragon.aim,dragon.duration,map);
                return;
            }
            if(dragon.phase>=1&&dist<dragon.range+1.75f&&visible){startInhale();return;}
            dragon.walkSpeed=0;
            const float stop=father&&dist>6.4f&&visible?6.65f:dragon.round>=4?3.6f*dragonPace():3.25f;
            if((!visible||dist>stop)&&dt>0){
                const V path=dragonWaypoint(party[prey].p,stop)-dragon.p;
                const float speed=father?(visible&&dist<dragon.range?4.f:9.f):(!visible||dist>dragon.range+1.5f?2.8f:1.45f)*dragonPace();
                const float stride=low(path.length(),dt*speed);
                if(stride>.0001f){
                    dragon.dir=path.unit();
                    if(craterOpen)dragon.dir=aroundVent(dragon.p,dragon.p+path);
                    const V next=rimSafe(dragon.p+dragon.dir*stride,1.f);
                    if(clear(dragon.p,next,.45f))dragon.p=next;
                    dragon.walkSpeed=stride/dt;dragon.walked+=stride;
                }
            }
            return;
        }
        if(dragon.state==5){
            // Charge only time inside the cone, including a partial final step.
            const float exposure=low(dt,remaining);
            const float damagePerSecond=(map==1?20.f:14.f)*dragon.power;
            if(exposure>0)for(int i=0;i<partySize();i++){
                if(party[i].hp>0&&inFire(party[i].p))
                    wound(i,dragon.p,damagePerSecond*exposure,true);
            }
            dragon.biteTimer-=dt;
            if(dragon.biteTimer<=0){
                dragon.biteTimer+=BiteCadence;
                // A wizard standing directly beneath the jaw can still be bitten.
                for(int i=0;i<localPlayers;i++)if(inDragonBite(party[i].p))wound(i,dragon.p,12*dragon.power);
            }
        }
        if(dragon.phase<1)return;
        if(dragon.state==4){
            constexpr float flame[]={2.1f,1.15f,1.5f,0,1.8f};
            dragon.biteTimer=0;dragonPhase(5,flame[map]);emit(DragonBreath,0,dragon.p,dragon.aim,dragon.duration,map);
        }else if(dragon.state==7){
            if(hourBreaks()){
                dragonPhase(8,1);
                openDepth(crossing.revolutions?Heal:Eclipse);
            }else if(dragon.round==3||dragon.round==4){
                dragonPhase(11,nativeShore?5.f:2.15f);
                if(map==4&&dragon.round==3)openDepth(2);
                for(auto& enemy:dead){enemy.moving=0;enemy.casting=0;}
                emit(HordeScream,0,dragon.p,{},dragon.duration,map);
            }else{
                if(daybreakScene()){
                    dropParentReward();
                    for(int i=0;i<localPlayers;i++)player(i).invulnerable=high(player(i).invulnerable,1.6f);
                }
                dragonPhase(8,1);
            }
        }
        else{
            float rest=dragon.state==2?.32f:map==1?2.3f:3.2f;
            if(dragon.round==5&&dragon.state==5){rest=.7f;dragon.passAfterFlame=true;}
            else if(map==2&&dragon.state==5&&dragon.hp<dragon.maxHp*.5f&&!(dragon.volley++%2))rest=.55f;
            dragonPhase(3,rest/dragonPace());
        }
    }
