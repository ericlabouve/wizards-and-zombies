// The court inherits the guardian's targeting slot, loot and XP milestones.
// Every hazard is telegraphed from a locked
// origin, and samples the same wall mask as an ordinary spell.
    enum AstralMove { Still, Toll, Hammer, Undertow, Meridian, Starfall, Midnight, Sunbreak, Moonfall, Shears };
    struct Court {
        int move,serial,hits,marks;
        V mark[4];
        float reach,width,radius;
        V hand,twin,blade[2];
        float slope;
        // In the native Engine the two rays are separate combatants. Keep
        // one total for the encounter milestone and one death per body.
        V twinDir,fallen,fallenDir;
        float moonHp,fallenLeft;
        int trackMask;
        bool moonOnly;
        float posture,staggerLeft,strain[2];
        int brokenMask;
    } court;
    static constexpr float DaybreakSeconds=6.8f;
    bool daybreakScene()const{return map==4&&dragon.round==5&&dragon.state==7;}
    float firstLight()const{
        if(map!=4||dragon.round!=5)return 0;
        return dragon.state==8?1.f:dragon.state==7?dragon.phase:0.f;
    }
    bool hourBreaks()const{return map==4&&dragon.round==6&&dragon.state==7;}
    bool courtScene()const{return map==4&&(dragon.state==2||dragon.state==7||dragon.state==9||(!nativeShore&&dragon.state==11)||dragon.state==12);}
    void lastHour(){
        placeDragon(6,5);
        // Land on solid salt opposite the closest wizard. A player may
        // have finished the wave right on top of the central dial.
        const V from=party[closestHuman({0,0})].p;
        dragon.p=dragon.lair=mantaLanding({0,from.z>=0?-6.f:6.f});
        wakeDragon();
    }
    void summonCourt(){
        court={};
        constexpr float size[]={1,1,1,1.38f,1.85f,1.14f};
        dragon.scale=size[dragon.round-1];
        fitCourt();
    }
    // The opening guardian exists before the player count is known.
    // Scale once while asleep and on later summons. A fallen wizard,
    // a revived one or a CPU companion must never move a live health bar.
    void fitCourt(){
        if(dragon.round<1||dragon.round>6)return;
        constexpr float life[]={3200,4200,9200,15750,24000,32000};
        const float extra=dragon.round==1?.75f:.5f;
        dragon.hp=dragon.maxHp=life[dragon.round-1]*(1.f+extra*(localPlayers-1))*(1+.5f*echoPower());
        if(nativeShore&&dragon.round==4){
            court.moonHp=dragon.hp*.5f;
            court.twin=dragon.p+V{5,0};court.twinDir={0,1};
        }
    }
    // Pick a flight lane with several metres of space between wings and
    // wizards. The default pair faces the landing. A sprint during the
    // respite can force an alternate approach, without using the loot RNG.
    void skyArrival(){
        const bool pair=dragon.round==4;
        constexpr V lanes[]={{-3,5},{4,5},{-4,-8},{3,-8},{-10,11},{10,11},
                             {-16,3},{15,3},{0,-15},{16,-16},{-16,-16},{0,8}};
        auto choose=[&](bool second){
            float best=-1e6f;
            V at=dragon.p;
            for(V p:lanes){
                const float gap=(dragon.p-p).length();
                if(second&&gap<6)continue;
                if(!clear(p,p,.7f))continue;
                const V near=party[closestHuman(p)].p;
                const float range=(near-p).length();
                const float score=low(7,range)*3-high(0,range-14)
                    +(clear(near,p,.04f)?7.f:0.f)-(second?absVal(gap-7.f)*.44f:0.f);
                if(score>best){best=score;at=p;}
            }
            return at;
        };
        dragon.p=dragon.lair=choose(false);
        faceHuman();
        if(pair){
            court.twin=choose(true);
            court.twinDir=(party[closestHuman(court.twin)].p-court.twin).unit();
        }
    }
    bool twinsApart()const{
        if(nativeShore)return dragon.round==4&&!court.moonOnly&&court.moonHp>0;
        return map==4&&court.move==Shears&&(dragon.state==4||dragon.state==5);
    }
    // A single hit never spills through into a different target. If
    // Sun falls, promote Moon in place without changing her remaining HP.
    void strikeRay(float amount,bool moon){
        auto& c=court;
        const float sun=high(0,dragon.hp-c.moonHp-(moon?0.f:amount));
        if(moon)c.moonHp=high(0,c.moonHp-amount);
        dragon.hp=sun+c.moonHp;
        if(sun>0&&c.moonHp>0)return;
        c.fallen=moon?c.twin:dragon.p;
        c.fallenDir=moon?c.twinDir:dragon.dir;
        c.fallenLeft=1.5f;
        c.moonOnly=!moon;
        if(c.moonOnly){dragon.p=c.twin;dragon.dir=c.twinDir;}
        dragon.routeMask=-1;
        dragon.aim=dragon.dir;
        // Cut the joint sweep as soon as its first source falls.
        c.move=Still;c.marks=c.hits=0;
        dragonPhase(3,2.3f);
        for(int i=0;i<localPlayers;++i)if(player(i).target==MaxDead){
            // The other wing may already be targeted mid-cast by a
            // teammate. Only break locks on the wing that actually fell.
            if(player(i).autoLocked&&bool(c.trackMask&(1<<i))!=moon)continue;
            player(i).target=-1;
            player(i).autoLocked=false;
        }
        c.trackMask=0;
    }
    void damageBodies(bool sun,bool moon,float amount,int who,int slot=-1){
        // An area that catches both can harm both, as with two independent
        // enemies. Never count one hit twice on the shared browser body.
        if(sun)damageDragon(amount,true,who,slot);
        if(moon&&(nativeShore||!sun))damageDragon(amount,true,who,slot,true);
    }
    V shearLine(int wing,float t)const{
        const auto& c=court;
        if(nativeShore){
            // The visible crossing is the exact strike. Stepping to the
            // side clears it for the entire cast, even without jumping.
            return (c.mark[0]-(wing?c.twin:dragon.p)).unit();
        }
        const V perp={c.hand.z,-c.hand.x};
        return (c.hand+perp*((wing?-1.f:1.f)*c.slope*(2*t-.12f))).unit();
    }
    void swingShears(float t){
        auto& c=court;
        for(int k=0;k<2;k++)c.blade[k]=shearLine(k,t);
    }
    bool openShears(){
        auto& c=court;
        const V prey=party[closestHuman(dragon.p)].p;
        const V to=prey-dragon.p;
        const float r=to.length();
        if(r<4.25f||r>c.reach-.5f)return false;
        if(nativeShore){
            if(!twinsApart())return false;
            const V other=prey-c.twin;
            if(other.length()<4.25f||other.length()>c.reach-.5f||!clear(c.twin,prey))return false;
            c.mark[0]=prey;
            c.width=.62f;swingShears(0);
            return true;
        }
        // Use a chord of the circle around the marked player. Both rays
        // approach that point on the same tick, even across the network.
        const V heading=to.unit(),normal={heading.z,-heading.x};
        // Keep the secondary body within 46 degrees of the first.
        for(float spread=low(3.45f,r*.39f);spread>=1.65f;spread-=.65f){
            for(int k=0;k<2;k++){
                const float sine=(k==(c.serial&1)?1.f:-1.f)*spread/r;
                const float cosine=squareRoot(1-sine*sine);
                const V across=normal*cosine+heading*sine;
                const V moon=dragon.p+across*(2*r*sine);
                if(!inBounds(moon)||!accessible(moon)||!clear(dragon.p,moon,.39f)||!clear(moon,prey,.04f))continue;
                c.twin=moon;c.hand=heading*cosine-normal*sine;
                c.slope=sine/cosine;c.width=.68f;
                swingShears(0);
                return true;
            }
        }
        return false;
    }
    bool moonInSight(V from,V dir)const{
        if(!twinsApart()||!clear(from,court.twin))return false;
        const V moon=court.twin-from,sun=dragon.p-from;
        if(nativeShore){
            if(moon.dot(dir)<=0||moon.dot(moon)>36.f*36.f)return false;
            if(sun.dot(sun)>36.f*36.f||!clear(from,dragon.p))return true;
            const float lead=moon.unit().dot(dir)-sun.unit().dot(dir);
            return absVal(lead)<.0001f?moon.dot(moon)<sun.dot(sun):lead>0;
        }
        return moon.dot(dir)>0&&(!clear(from,dragon.p)||moon.unit().dot(dir)>sun.unit().dot(dir));
    }
    static constexpr float TollDuration=1.35f, JumpLead=.42f;
    // The front reaches each seat at a different instant. A player behind
    // cover or behind the crest can save their jump for the next tide.
    bool courtJumpDue(int who)const{
        if(nativeShore||map!=4||(dragon.state!=4&&dragon.state!=5))return false;
        if(court.move!=Toll)return jumpShears(who);
        if(who>=localPlayers||(court.hits&(1<<who))||party[who].hp<=0||
           soaring(who)||player(who).jumpHeight>0)return false;
        const float elapsed=dragon.state==4?dragon.elapsed-dragon.duration:dragon.elapsed;
        const float dist=(party[who].p-dragon.p).length();
        return elapsed>=-JumpLead&&dist<=court.reach+.24f&&
               dist>=elapsed*court.reach/TollDuration-.24f&&
               dist<=(elapsed+JumpLead)*court.reach/TollDuration+.24f&&
               clear(dragon.p,party[who].p,.02f);
    }
    static constexpr float ShearDuration=1.63f;
    // Cue only a rider in the upcoming sweep. Project onto the wedge from
    // the current heading to the blade 0.42s ahead, including its thickness.
    bool jumpShears(int who)const{
        if(nativeShore||!twinsApart()||court.move!=Shears||(dragon.state!=4&&dragon.state!=5)||who>=localPlayers||(court.hits&(1<<who))||
           party[who].hp<=0||soaring(who)||player(who).jumpHeight>0)return false;
        const float elapsed=dragon.state==4?dragon.elapsed-dragon.duration:dragon.elapsed;
        if(elapsed<-JumpLead)return false;
        const float until=low(1,(elapsed+JumpLead)/ShearDuration);
        for(int i=0;i<2;i++){
            const V origin=i?court.twin:dragon.p,delta=party[who].p-origin;
            if(delta.dot(delta)>court.reach*court.reach)continue;
            const V a=court.blade[i],b=shearLine(i,until);
            const float da=delta.x*a.z-delta.z*a.x,db=delta.x*b.z-delta.z*b.x;
            if((delta.dot(a)>0||delta.dot(b)>0)&&
               (da*db<=0||absVal(da)<=court.width||absVal(db)<=court.width)&&
               clear(origin,party[who].p,.02f))return true;
        }
        return false;
    }
    bool shearsContact(V at)const{
        for(int i=0;i<2;i++){
            const V origin=i?court.twin:dragon.p;
            const V gap=at-origin,ray=court.blade[i];
            if(gap.dot(ray)<0||gap.dot(gap)>court.reach*court.reach)continue;
            if(absVal(gap.x*ray.z-gap.z*ray.x)<=court.width&&clear(origin,at,.02f))return true;
        }
        return false;
    }
    V courtOrigin()const{
        return nativeShore&&twinsApart()&&court.move==Starfall?court.twin:dragon.p;
    }
    bool rayCanStrike(V from)const{
        const V target=party[closestHuman(from)].p;
        return (target-from).length()<=16.f&&clear(from,target,.04f);
    }
    void windCourtAttack(){
        auto& c=court;
        const int n=c.serial++;
        const int stage=dragon.round;
        if(stage==1)c.move=n%2?Hammer:Toll;
        else if(stage==2)c.move=n%3==2?Toll:Undertow;
        else if(stage==3)c.move=n%3==2?Starfall:n%3?Moonfall:Sunbreak;
        else if(stage==6){
            constexpr int attacks[]={Midnight,Toll,Starfall,Meridian,Toll};
            c.move=attacks[n%5];
        }
        else if(stage==4&&nativeShore){
            // Sun draws a line, Moon rains stars, then they cross beams.
            // A lone survivor retains its signature and a marked strike.
            if(!twinsApart())c.move=n%2?Hammer:c.moonOnly?Starfall:Meridian;
            else if(!rayCanStrike(dragon.p))c.move=Starfall;
            else if(!rayCanStrike(c.twin))c.move=Meridian;
            else c.move=n%3==2?Starfall:n%3?Meridian:Shears;
        }
        else if(stage==4)c.move=n%3==2?Starfall:n%3?Meridian:Shears;
        else{
            constexpr int attacks[]={Midnight,Starfall,Toll,Meridian,Hammer};
            c.move=attacks[n%5];
        }
        // Native casts have a stationary, clearly marked footprint.
        // Replace every expanding toll with a sidestep or a marked spot.
        if(nativeShore&&c.move==Toll)c.move=stage==1?Undertow:Hammer;
        c.marks=c.hits=0;
        c.reach=stage==1?10.f:stage==2?15.f:19.f;
        c.radius=c.move==Hammer?3.f:2.25f;
        if(c.move==Sunbreak||c.move==Moonfall){
            // Frame the nearest wizard in the corona. The circle locks
            // before anyone starts moving, including in shared view.
            float r=(party[closestHuman(dragon.p)].p-dragon.p).length();
            c.radius=low(10,high(5,r+(c.move==Sunbreak?2.6f:-2.6f)));
            c.reach=18;
        }
        c.width=c.move==Undertow?1.8f:.8f;
        c.hand=dragon.aim=dragon.dir;
        if(c.move==Shears&&!openShears())c.move=Meridian;
        if(c.move==Starfall||c.move==Hammer){
            // Stack marks, not damage. A co-op partner is never a multiplier.
            for(int k=0;k<localPlayers;k++){
                const int i=(closestHuman(courtOrigin())+k)%localPlayers;
                if(party[i].hp<=0||!clear(courtOrigin(),party[i].p))continue;
                c.mark[c.marks++]=party[i].p;
                if(c.move==Hammer)break;
            }
        }
        if(c.move==Undertow)c.reach=fireLength(dragon.p,dragon.aim);
        // A shattered eye narrows the lanes and slows subsequent targeting.
        if(nativeShore&&(c.brokenMask&2)){
            c.width*=.7f;
            if(c.move==Starfall||c.move==Hammer)c.radius*=.7f;
        }
        dragonPhase(4,nativeShore&&stage==4?2.1f:c.move==Shears?1.94f:c.move==Sunbreak||c.move==Moonfall?2.2f:stage==5&&c.move!=Hammer?1.12f:1.52f);
        if(nativeShore&&(c.brokenMask&2))dragon.duration*=1.35f;
        emit(DragonInhale,0,courtOrigin(),dragon.aim,dragon.duration,map);
    }
    bool courtContact(int who,float before)const{
        return courtContactAt(party[who].p,before);
    }
    bool courtContactAt(V p,float before)const{
        const auto& c=court;
        if(c.move==Shears)return shearsContact(p);
        const V delta=p-dragon.p;
        const float dist=delta.length();
        if(!clear(courtOrigin(),p,.02f))return false;
        if(c.move==Hammer||c.move==Starfall){
            for(int i=0;i<c.marks;i++)
                if((p-c.mark[i]).length()<=c.radius)return true;
            return false;
        }
        if(c.move==Sunbreak)return dist<=c.radius;
        if(c.move==Moonfall)return dist>=c.radius&&dist<=c.reach;
        if(dist>c.reach+.28f)return false;
        if(c.move==Toll){
            return !nativeShore&&dist>=before*c.reach-.24f&&dist<=dragon.phase*c.reach+.24f;
        }
        const float along=delta.dot(c.hand);
        const float side=absVal(delta.x*c.hand.z-delta.z*c.hand.x);
        if(c.move==Undertow)return along>-.25f&&side<c.width;
        // A brass resonator grounds the clock hands at midnight.
        if(resonatorAt(p)>=0)return false;
        if(c.move==Midnight)return side<c.width||absVal(along)<c.width;
        return along>=0&&side<c.width;
    }
    // Mirror only hazards whose footprint is fixed during the warning.
    // A rotating hand can still reach someone outside its starting line.
    // For that move only an occupied dial guarantees shelter.
    int courtFooting(int who)const{
        if(map!=4||(dragon.state!=4&&!(nativeShore&&dragon.state==5))||who>=localPlayers||party[who].hp<=0)return 0;
        if(nativeShore&&(court.move==Shears||court.move==Midnight||court.move==Meridian))
            return courtContact(who,0)?-1:1;
        switch(court.move){
            case Sunbreak:case Moonfall:case Hammer:case Starfall:case Undertow:
                return courtContact(who,0)?-1:1;
            case Midnight:case Meridian:
                return resonatorAt(party[who].p)>=0?1:0;
            default:return 0;
        }
    }
    float courtRange()const{return dragon.round==1?8.4f:dragon.round==2?13.f:dragon.round==3?11.4f:16.f;}
    // Approach on different flanks. If a wizard is against a wall, keep
    // a firing lane open rather than pursuing into contact. A ray around
    // a bend follows the same validated path graph as a wizard companion.
    void glideWing(bool moon,float dt){
        auto& c=court;
        V& pos=moon?c.twin:dragon.p;
        V& dir=moon?c.twinDir:dragon.dir;
        const V other=moon?dragon.p:c.twin;
        const int who=closestHuman(pos);
        const V goal=party[who].p,delta=goal-pos;
        const float distance=delta.length();
        if(distance>.01f)dir=delta.unit();
        const bool visible=clear(pos,goal,.04f);
        V glide;
        if(visible){
            V side={dir.z,-dir.x};
            const float bank=(moon?-1.f:1.f)*((c.serial/2)%2?-1.f:1.f);
            glide=dir*clamp((distance-(moon?10.f:8.f))*.55f,-1,1)+side*(bank*.52f);
            if(twinsApart()&&(other-pos).length()<6)glide=glide+(pos-other).unit()*1.2f;
        }else glide=pursue(pos,goal,&partyRoutes[who]);
        const V step=glide*(dt*(moon?4.2f:3.7f)/high(1,glide.length()));
        // Test both projected components too, to glide along a bank.
        const V choices[]={step,{step.x,0},{0,step.z}};
        for(V displacement:choices){
            if(displacement.dot(displacement)<.0000001f)continue;
            const V next=pos+displacement;
            if(!inBounds(next)||!clear(pos,next,.405f))continue;
            if(visible&&((goal-next).length()<low(distance,5.f)||!clear(next,goal,.04f)))continue;
            if(twinsApart()&&(other-next).length()<low((other-pos).length(),4.8f))continue;
            pos=next;
            if(!moon){dragon.walked+=displacement.length();dragon.walkSpeed=displacement.length()/high(dt,.0001f);}
            break;
        }
    }
    void tickCourt(float dt){
        auto& c=court;
        const int stage=dragon.round;
        if(nativeShore)c.fallenLeft=decay(c.fallenLeft,dt);
        if(nativeShore&&stage==4&&dragon.state==3){
            if(dragon.phase>=1&&(rayCanStrike(dragon.p)||(twinsApart()&&rayCanStrike(c.twin)))){
                windCourtAttack();return;
            }
            dragon.walkSpeed=0;
            glideWing(false,dt);
            if(twinsApart())glideWing(true,dt);
            return;
        }
        if(dragon.state==3){
            const int target=closestHuman(dragon.p);
            const V prey=party[target].p;
            const V to=prey-dragon.p;
            const float dist=to.length();
            if(dist>.01f)dragon.dir=to.unit();
            const bool visible=clear(dragon.p,prey,.04f);
            const float range=courtRange();
            // Avoid cueing a jump and a strike together. A diagonal tide
            // at the far end of the map shouldn't silence the whole court.
            const bool nearCrest=orrery.speed>0&&!(orrery.crossed&(1<<target))&&
                prey.dot(tideHeading())-tideFront()<orrery.speed*3.6f;
            if(dragon.phase>=1&&visible&&dist<range&&(!nearCrest||stage>=4)){
                windCourtAttack();return;
            }
            dragon.walkSpeed=0;
            if(!visible||dist>3.2f*dragon.scale){
                const V path=dragonWaypoint(prey,2.9f)-dragon.p;
                const float stride=low(path.length(),dt*(stage==1?2.65f:stage==2?5.3f:4.4f));
                const V next=dragon.p+path.unit()*stride;
                if(stride>.0001f&&clear(dragon.p,next,.45f)){
                    dragon.p=next;dragon.dir=path.unit();
                    dragon.walked+=stride;dragon.walkSpeed=stride/dt;
                }
            }
        }else if(dragon.state==4){
            if(dragon.phase<1)return;
            const float duration[]={0,TollDuration,.38f,.45f,1.9f,.55f,2.3f,.62f,.62f,ShearDuration};
            dragonPhase(5,stage==6&&c.move==Midnight?3.5f:duration[c.move]);
            emit(DragonBreath,0,courtOrigin(),dragon.aim,dragon.duration,map);
        }else if(dragon.state==5){
            const float t=dragon.phase;
            if(!nativeShore&&c.move==Shears)swingShears(t);
            if(!nativeShore&&(c.move==Meridian||c.move==Midnight)){
                // Sweep a quarter turn without platform-specific trig.
                const V dir=dragon.aim;
                const V normal={dir.z,-dir.x};
                // The broken clock sweeps a quadrant, stops, then runs
                // backward. It can still only hit each seat once per cast.
                const float a=stage==6?1-absVal(1-2*t):t;
                c.hand=(dir*(1-a)+normal*(a*(c.serial%2?1.f:-1.f))).unit();
            }
            for(int i=0;i<partySize();i++){
                if(party[i].hp<=0||(c.hits&(1<<i)))continue;
                const float before=high(0,t-dt/dragon.duration);
                if(!courtContact(i,before)){
                    // An early sidestep earns no bonus. A last-moment dodge
                    // counts even if the wizard has cleared the footprint.
                    if(nativeShore&&i<localPlayers&&player(i).dodgeLeft>0&&courtContactAt(player(i).dodgeFrom,before))
                        perfectEscape(i,courtOrigin());
                    continue;
                }
                c.hits|=1<<i;
                if((c.move==Toll||c.move==Shears)&&i<localPlayers&&(soaring(i)||(!nativeShore&&player(i).jumpHeight>=.2f)))continue;
                const float amount=stage==1?24.f:stage==2?36.f:stage==3?54.f:stage==4?76.f:stage==6?124.f:112.f;
                wound(i,courtOrigin(),nativeShore&&(c.brokenMask&4)?amount*.65f:amount,false,MaxDead);
                // Reflect can start a departure or death even on the last
                // frame of a sweep. Preserve that transition and its XP.
                if(dragon.state!=5)return;
            }
            if(t>=1)dragonPhase(3,nativeShore&&stage==4?2.2f:stage>=5?.75f:stage==4?1.f:1.5f);
        }else if(dragon.phase>=1){
            const bool revealed=nativeShore&&dragon.state==2;
            if(revealed){
                for(int i=0;i<localPlayers;i++)if(party[i].hp>0)
                    player(i).invulnerable=high(player(i).invulnerable,3.f);
            }
            dragonPhase(3,revealed?5.f:.6f);
        }
    }
    void courtSnapshot(float* out)const{
        if(map!=4){out[0]=0;return;}
        const auto& c=court;
        out[0]=1;out[1]=c.move;out[2]=c.serial;out[3]=c.hits;out[4]=c.marks;
        out[5]=c.reach;out[6]=c.width;out[7]=c.radius;
        out[8]=c.hand.x;out[9]=c.hand.z;
        for(int i=0;i<4;i++){out[10+i*2]=c.mark[i].x;out[11+i*2]=c.mark[i].z;}
    }
