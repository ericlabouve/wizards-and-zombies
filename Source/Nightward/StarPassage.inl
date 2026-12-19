// Included inside Simulation. Keep the manta's position in the normal party
// slot. Each rider can choose a separate route over the same court.
    struct MantaRide {
        float left,cooldown,burst,pulse;
        V landing;
        float charge;
        int rings,chain,side;
        float link;
        bool gold;
    } manta[4];
    static constexpr float SkyTime=12.f,SkyRest=48.f,Ascent=.65f,Dive=.55f;
    static constexpr float PassageZ=21.6f,PassageHalfWidth=1.7f;

    bool soaring(int who)const{
        return map==4&&!training&&who>=0&&who<localPlayers&&manta[who].left>0;
    }
    static float mantaLift(float left){
        const float t=clamp(low((SkyTime-left)/Ascent,left/Dive),0,1);
        return 8*t*t*(3-2*t);
    }

    // Test the actual step at the arch. No proximity trigger when a gate
    // forms around a wizard, on a side approach or on the way back north.
    bool enterPassage(int who,V before,bool jump){
        if(map!=4||training||!passageReady()||mounted(who)||soaring(who))return false;
        auto& ride=manta[who];
        auto& a=party[who];
        if(ride.cooldown>0||a.hp<=0||before.z>PassageZ||a.p.z<PassageZ||a.p.z<=before.z)return false;
        const float t=(PassageZ-before.z)/(a.p.z-before.z);
        if(absVal(before.x+(a.p.x-before.x)*t)>PassageHalfWidth)return false;
        // Keep the rider's heading. Crossing the southern horizon takes
        // them to the north edge, with the whole court ahead of them.
        a.p.z=-PassageZ;
        ride={};ride.left=SkyTime;ride.landing=a.p;
        // A held jump must be released before it can start a dive. Do not
        // carry an old ward, spell windup or skiff into the sky.
        auto& ps=player(who);
        ps.jumpHeld=jump;
        ps.jumpHeight=ps.jumpVelocity=ps.windup=ps.recovery=0;
        ps.wardWork=0;ps.wardTarget=0;
        ps.target=-1;ps.autoLocked=false;
        a.casting=0;orrery.surf[who]=0;calls[who].channel=0;
        return true;
    }

    V mantaLanding(V p)const{
        // Also leave room for a mounted partner regrouping on wave clear.
        const auto safe=[&](V q){return inBounds(q)&&accessible(q)&&clear(q,q,.68f);};
        if(safe(p))return p;
        // A wall or a newly raised bank can sit under a rider. Search
        // outwards, breaking ties in a fixed order for network replays.
        constexpr V directions[]={{0,-1},{1,0},{0,1},{-1,0},
            {.7071f,-.7071f},{.7071f,.7071f},{-.7071f,.7071f},{-.7071f,-.7071f}};
        for(int ring=1;ring<=40;ring++)for(V direction:directions){
            const V candidate=p+direction*(.25f*ring);
            if(safe(candidate))return candidate;
        }
        return {0,9}; // Always accessible, even with the quay locked.
    }

    static constexpr int FlightRings=7;
    static constexpr float LinkTime=2.f;
    struct FlightRing {V p;float radius;};
    // The first fork picks which wing of the court to circle. Each later
    // fork offers a broad stationary ring or a small moving one. Drive the
    // crosswind from the simulation clock, without advancing the loot RNG.
    static FlightRing flightRing(const MantaRide& ride,float left,bool gold){
        constexpr V bluePath[FlightRings]={{-6,-12},{4,-2},{12,5},{3,13},{-6,7},{-10,-3},{0,1}};
        constexpr V goldPath[FlightRings]={{6,-12},{15,-5},{3,7},{15,16},{-4,16},{-17,5},{-5,-9}};
        const int i=ride.rings;
        if(i>=FlightRings)return {};
        V p=gold?goldPath[i]:bluePath[i];
        if(gold){
            const float t=(SkyTime-left)*.43f+i*.37f;
            const float wave=1-4*absVal(t-int(t)-.5f);
            const float drift=1.8f*wave*(1.5f-.5f*wave*wave);
            if(i%2)p.z+=drift;else p.x+=drift;
        }
        if(ride.side<0)p.x=-p.x;
        return {p,gold?1.85f:3.f};
    }
    static bool catchFlightRing(MantaRide& ride,V start,V end,float before){
        if(ride.rings>=FlightRings)return false;
        // Sweep in the frame of the moving target to count grazing passes.
        for(int lane=0;lane<2;lane++){
            const auto ring=flightRing(ride,before,lane);
            const V a=start-ring.p,b=end-flightRing(ride,high(Dive,ride.left),lane).p;
            const V v=b-a;
            const V gap=a+v*clamp(-a.dot(v)/high(.000001f,v.dot(v)),0,1);
            if(gap.dot(gap)>ring.radius*ring.radius)continue;
            if(!ride.rings)ride.side=lane?1:-1;
            ++ride.rings;
            ++ride.chain;
            ride.link=LinkTime;
            ride.gold=lane;
            ride.charge=low(1,ride.charge+(lane?.24f:.12f)+(ride.chain>1?.04f:0));
            return true;
        }
        return false;
    }
    void mantaStrike(int who,bool landing,bool ring=false){
        auto& ride=manta[who];
        const V origin=party[who].p;
        const float power=ride.rings==FlightRings?1.5f:ride.charge;
        const float radius=landing?8+3*power:ring?6.5f:4.4f;
        if(landing)ride.burst=1;else ride.pulse=1;
        emit(Strike,who,origin,{},radius,0);
        // Sky light falls vertically. The landing shock travels along the
        // deck, so the palace walls screen it. Neither hits a closed sill.
        const auto reaches=[&](V p,float range){
            const V delta=p-origin;
            return delta.dot(delta)<=range*range&&(!landing||clear(origin,p,.02f));
        };
        for(auto& e:dead){
            if(e.hp<=0||e.pact||e.entrySlot||!reaches(e.p,radius))continue;
            if(landing)e.stun=high(e.stun,1.2f+1.35f*power);
            const float harm=landing?180+260*power+e.maxHp*(.35f+.55f*power):
                             ring?120+.4f*e.maxHp:75+.23f*e.maxHp;
            damage(e,harm,true,who);
        }
        if(dragonTarget()){
            const float reach=radius+1.2f*rivalScale();
            damageBodies(reaches(dragon.p,reach),nativeShore&&twinsApart()&&reaches(court.twin,reach),
                         landing?480+820*power:ring?185:109,who);
        }
    }

    // Nine passes of starlight in a full flight. Use remaining time so
    // crossing a frame boundary can't lose a strike or require a new timer.
    static int skyBeats(float left){
        const float elapsed=SkyTime-left-.85f;
        return elapsed<0?0:1+int(elapsed/1.25f);
    }
    bool flyPassage(int who,float dt,V move,V facing,bool jump){
        if(map!=4||training||!passageReady())return false;
        auto& ride=manta[who];
        ride.cooldown=decay(ride.cooldown,dt);
        const bool bursting=ride.burst>0;
        ride.burst=decay(ride.burst,dt/.75f);
        ride.pulse=decay(ride.pulse,dt/.38f);
        if(ride.left<=0){
            if(bursting&&!ride.burst){
                const float rest=ride.cooldown;
                ride={};ride.cooldown=rest;
            }
            return false;
        }
        auto& a=party[who];
        auto& ps=player(who);
        const bool dive=jump&&!ps.jumpHeld&&ride.left<=SkyTime-Ascent&&ride.left>Dive;
        ps.jumpHeld=jump;
        if(facing.dot(facing)>.01f)a.dir=facing.unit();
        const float before=dive?Dive:ride.left;
        ride.left=decay(before,dt);
        if(before>Dive){
            const float steer=low(dt,before-Dive);
            const V start=a.p;
            const V next=a.p+move*(12*steer);
            const float edge=mapLimit();
            a.p={clamp(next.x,-edge,edge),clamp(next.z,-edge,edge)};
            ride.landing=mantaLanding(a.p);
            ride.link=decay(ride.link,steer);
            if(!ride.link)ride.chain=0;
            if(catchFlightRing(ride,start,a.p,before))mantaStrike(who,false,true);
            else if(skyBeats(before)!=skyBeats(ride.left))mantaStrike(who,false);
        }
        if(ride.left<=Dive){
            // Commit to one landing point. Finish moving sideways above
            // the six-metre pillars, before the steep part of the dive.
            const float start=low(before,Dive)-.4f;
            if(ride.left<=.4f)a.p=ride.landing;
            else if(start>0)a.p=a.p+(ride.landing-a.p)*(1-(ride.left-.4f)/start);
            a.moving=0;
            if(ride.left<=0){
                ride.cooldown=SkyRest;
                mantaStrike(who,true);
            }
        }
        return true;
    }

    void snapshotFlightCourse(float* out,int viewSeat=0)const{
        for(int i=0;i<4;i++){
            const int id=i==0?viewSeat:i==viewSeat?0:i;
            float* row=out+i*10;
            for(int j=0;j<10;j++)row[j]=0;
            if(!soaring(id)||!passageReady())continue;
            const auto& ride=manta[id];
            row[0]=ride.rings;row[1]=ride.chain;row[2]=ride.link/LinkTime;
            row[3]=ride.gold;
            if(ride.left<=Dive)continue;
            for(int lane=0;lane<2;lane++){
                const auto ring=flightRing(ride,ride.left,lane);
                row[4+3*lane]=ring.p.x;row[5+3*lane]=ring.p.z;row[6+3*lane]=ring.radius;
            }
        }
    }

    void snapshotPassage(float* out,int viewSeat=0)const{
        for(int i=0;i<4;i++){
            const int id=i==0?viewSeat:i==viewSeat?0:i;
            float* row=out+i*8;
            if(map!=4||training||id>=localPlayers||!passageReady()){
                for(int j=0;j<8;j++)row[j]=0;
                continue;
            }
            const auto& ride=manta[id];
            row[0]=ride.left;row[1]=mantaLift(ride.left);
            row[2]=ride.cooldown;row[3]=ride.burst;row[4]=ride.pulse;
            row[5]=ride.landing.x;row[6]=ride.landing.z;row[7]=ride.charge;
        }
    }
