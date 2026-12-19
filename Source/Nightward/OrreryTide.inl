// Included inside Simulation. Pad zero belongs to the open hall. The other
// six align with the seal bits, and travel to the renderer in the snapshot.
    static constexpr V Resonators[]={{0,2},{-16,4},{16,4},{-15,-14},{15,-14},{0,19},{0,-12}};
    static constexpr float ResonatorRadius=2.1f;
    struct {
        int serial,crossed,fired,lastPads,streak,chart;
        float time,speed;
        // Display only. A catch is shared, but jumps and impacts are personal.
        int outcome[4];
        float flash[7],surf[4];
        V bearing[4];
    } orrery;
    static constexpr float SurfDuration=8;
    bool surfing(int i)const{
        return map==4&&!training&&!mounted(i)&&party[i].hp>0&&orrery.surf[i]>0;
    }
    // A ridden hippocamp can catch a crest from wave one. The clock is
    // shared with the skiff, but neither bonus transfers on a mount change.
    bool ridingCrest(int i)const{
        return map==4&&!training&&mounted(i)&&party[i].hp>0&&orrery.surf[i]>0;
    }
    V tideHeading()const{
        // The browser shore teaches four bearings. Beneath the sea, turn
        // through the eight points of the compass. The Engine skips two
        // points per turn. The Strand reverses the original procession.
        constexpr float d=.70710678f;
        constexpr V currents[]={{0,1},{-d,d},{-1,0},{-d,-d},{0,-1},{d,-d},{1,0},{d,d}};
        const int step=crossing.depth==0?(crossing.revolutions?3:2):crossing.depth==1?1:crossing.depth==2?3:7;
        return currents[((orrery.serial-1)&7)*step&7];
    }
    // Cover both far corners before clearing the hit mask. Changing
    // bearing on a descent also starts a fresh warning (arriveBelow).
    float tideExtent()const{return crossing.depth&&!(orrery.serial&1)?35.f:26.f;}
    float tideFront()const{return orrery.time*orrery.speed-tideExtent();}
    int resonatorAt(V p)const{
        for(int j=0;j<7;j++)if(!j||(opened&(1<<(j-1)))){
            const V v=p-Resonators[j];
            if(v.dot(v)<=ResonatorRadius*ResonatorRadius)return j;
        }
        return -1;
    }
    void ringResonator(int index,int who){
        auto& t=orrery;
        const int bit=1<<index;
        // Alternating sites on consecutive tides or catching at distinct
        // sites on this tide grows the chord. Camping remains safe.
        if(!t.fired&&(bit&t.lastPads))t.streak=0;
        if(t.streak<4)++t.streak;
        t.fired|=bit;
        t.flash[index]=1;
        const bool complete=t.chart!=127&&(t.chart|bit)==127;
        t.chart|=bit;
        for(int i=0;i<localPlayers;i++){
            auto& ps=player(i);
            ps.mana+=t.streak;
            ps.castMana=low(ps.maxMana,ps.castMana+8*t.streak);
            // The Syzygy winds spell cooldowns back by a second per note.
            if(dragonsSlain()>=4)for(float& cd:ps.cooldown)cd=decay(cd,float(t.streak));
            if(complete&&party[i].hp>0){
                auto& a=party[i];
                a.shield=high(a.shield,100.f);
                a.shieldTime=high(a.shieldTime,45.f);
            }
        }

        // Lock the nearest visible targets in slot order. This also keeps
        // friendly pacts and zombies still behind a sealed sill safe.
        const V origin=Resonators[index];
        // The Bell Prior's clapper interrupts an entire close-packed crowd.
        if(dragonsSlain()>=1)for(auto& e:dead){
            if(e.hp<=0||e.entrySlot||e.pact||(e.p-origin).length()>6||!clear(origin,e.p))continue;
            e.stun=high(e.stun,1.65f);e.casting=0;
        }
        bool struck[MaxDead]={};
        for(int ray=0;ray<2+t.streak;ray++){
            int best=-1;
            float distance=14*14;
            for(int i=0;i<MaxDead;i++){
                const auto& e=dead[i];
                if(struck[i]||e.hp<=0||e.pact||e.entrySlot)continue;
                const V v=e.p-origin;
                if(v.dot(v)<distance&&clear(origin,e.p)){best=i;distance=v.dot(v);}
            }
            if(best<0)break;
            struck[best]=true;
            auto& e=dead[best];
            emit(Beam,-1,origin,e.p,1.75f,7);
            e.stun=high(e.stun,1.15f);
            damage(e,80.f+e.maxHp*(.29f+.11f*t.streak),true,who);
        }
    }
    // In the native game the brass plates recharge together. Each human
    // can ring one plate per interval without waiting for a moving front.
    // A shared plate pays only once, leaving the other seat free to move.
    static constexpr float DialRecharge=20.f;
    void tickDials(float dt){
        auto& t=orrery;
        if(!t.serial)t.serial=1;
        t.speed=0;
        t.time+=dt;
        if(t.time>=DialRecharge){
            ++t.serial;t.time-=DialRecharge;
            if(!t.fired)t.streak=0;
            t.lastPads=t.fired;
            t.crossed=t.fired=0;
            for(auto& outcome:t.outcome)outcome=0;
        }
        for(int i=0;i<localPlayers;i++){
            const auto& a=party[i];
            if((t.crossed&(1<<i))||a.hp<=0||soaring(i))continue;
            const int pad=resonatorAt(a.p);
            if(pad<0||(t.fired&(1<<pad)))continue;
            t.crossed|=1<<i;
            const int before=t.chart;
            ringResonator(pad,i);
            t.outcome[i]=(before!=127&&t.chart==127)?5:t.streak;
            // Keep the earned ride as an optional jump from a lit plate.
            if(mounted(i)||(dragonsSlain()>=2&&player(i).jumpHeight>=.2f)){
                t.surf[i]=SurfDuration;
                t.bearing[i]=a.dir;
            }
        }
    }
    void tickOrrery(float dt){
        if(map!=4||training||over||hordeFrozen()||hordeFleeing())return;
        auto& t=orrery;
        for(auto& f:t.flash)f=decay(f,dt*1.5f);
        if(nativeShore){tickDials(dt);return;}
        if(!t.serial){t.serial=1;t.speed=crossing.revolutions?13:8;t.time=-8;}
        // Never start a new warning during the between-wave respite. A
        // visible crest keeps moving, so a jump timed for it still works.
        if(pause>0&&t.time<-5.f)return;
        t.time+=dt;
        if(tideFront()>=tideExtent()+6.f){
            ++t.serial;
            t.time-=high(18,25-.5f*(wave-1))-low(5,echoPower()*2);
            t.speed=low(13,8+.45f*(wave-1));
            if(!t.fired)t.streak=0;
            t.lastPads=t.fired;
            t.crossed=t.fired=0;
            for(auto& result:t.outcome)result=0;
        }
        if(t.time<0)return;
        const V dir=tideHeading();
        // One crossing per controller, even after knockback, reversal,
        // dismounting or blinking. CPU companions have no jump control.
        for(int i=0;i<localPlayers;i++){
            Actor& a=party[i];
            if((t.crossed&(1<<i))||a.p.dot(dir)>tideFront())continue;
            t.crossed|=1<<i;
            if(soaring(i)){t.outcome[i]=-4;continue;}
            if(a.hp<=0){t.outcome[i]=-4;continue;}
            const int pad=resonatorAt(a.p);
            if(pad>=0){
                if(t.fired&(1<<pad)){t.outcome[i]=6;continue;}
                const int before=t.chart;
                ringResonator(pad,i);
                t.outcome[i]=(before!=127&&t.chart==127)?5:t.streak;
            }else if(player(i).jumpHeight>=.2f){
                t.outcome[i]=-2;
                if(mounted(i)||dragonsSlain()>=2){
                    t.surf[i]=SurfDuration;
                    t.bearing[i]=a.dir;
                }
            }
            else{
                const float hp=a.hp;
                wound(i,a.p-dir*2,low(30,15+1.5f*wave));
                t.outcome[i]=a.hp<hp?-1:-3;
                if(a.hp<hp&&a.hp>0)a.p=travel(a.p,dir*2.25f,mounted(i)?MountedRadius:.41f);
            }
        }
    }
    void snapshotSurfers(float* out,int viewSeat)const{
        for(int i=0;i<4;i++){
            const int id=i==0?viewSeat:i==viewSeat?0:i;
            out[3*i]=id<localPlayers&&surfing(id)?orrery.surf[id]:0;
            out[3*i+1]=orrery.bearing[id].x;out[3*i+2]=orrery.bearing[id].z;
        }
    }
    void snapshotOrrery(float* out,int viewSeat=0)const{
        const auto& t=orrery;
        if(map!=4||training||!t.serial){
            for(int i=0;i<32;i++)out[i]=0;
            return;
        }
        // Four seats, two seven-bit sets and the network game flag.
        // Every integer below 2^24 survives a float snapshot exactly.
        out[0]=t.speed;out[1]=t.time;out[2]=t.serial;
        out[3]=t.crossed|(t.fired<<4)|(t.lastPads<<11)|(int(online)<<18);
        out[4]=t.streak;out[5]=t.chart;out[6]=ResonatorRadius;
        for(int i=0;i<4;i++)out[7+i]=t.outcome[i==0?viewSeat:i==viewSeat?0:i];
        for(int j=0;j<7;j++){
            out[11+j*3]=Resonators[j].x;
            out[12+j*3]=Resonators[j].z;
            out[13+j*3]=t.flash[j];
        }
    }
