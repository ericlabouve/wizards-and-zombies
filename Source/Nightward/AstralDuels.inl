// Native combat. All reactions run on the same fixed tick as movement;
// rendering never decides a hit, chooses a victim or consumes a charge.
    static constexpr float DodgeDuration=.28f, DodgeSpeed=3.5f/DodgeDuration;
    int directCaster=-1;
    bool directCharge=false;
    int executionTarget(int who=0)const{
        if(!nativeCombat||who<0||who>=localPlayers||party[who].hp<=0||soaring(who)||
           player(who).executeLeft>0||player(who).dodgeLeft>0||reviveTarget(who)>=0)return -1;
        int best=-1;
        float range=2.75f;
        for(int i=0;i<MaxDead;i++){
            const auto& e=dead[i];
            if(e.hp<=0||e.staggerLeft<=0||e.entrySlot||e.pact||glassBody(e)||regent(e))continue;
            const float d=(party[who].p-e.p).length();
            if(d<range&&clear(party[who].p,e.p)){best=i;range=d;}
        }
        return best;
    }
    void finishDuel(int who,int victim){
        auto& ps=player(who);
        auto& a=party[who]; auto& e=dead[victim];
        const V toward=e.p-a.p;
        if(toward.length()>.001f)a.dir=toward.unit();
        ps.counterChain={};
        ps.executeLeft=1.15f;ps.executionPoint=e.p;ps.invulnerable=high(ps.invulnerable,1.24f);
        ps.cancelCharge();ps.parryLeft=0;
        a.moving=0;
        ps.castMana=low(ps.maxMana,ps.castMana+20);
        a.hp=low(a.maxHp,a.hp+.15f*a.maxHp);
        emit(Execute,who,a.p,e.p,1,e.type);
        damage(e,e.hp+e.maxHp,true,who,{},.62f,0,true);
    }
    void tickDuel(int who,float dt,V move,int flags){
        auto& ps=player(who);
        ps.riposte=decay(ps.riposte,dt);
        ps.parryLeft=decay(ps.parryLeft,dt);
        if(ps.parryLeft<.00001f)ps.parryLeft=0;
        ps.parryRecovery=decay(ps.parryRecovery,dt);
        ps.dodgeLeft=decay(ps.dodgeLeft,dt);
        ps.executeLeft=decay(ps.executeLeft,dt);
        if(ps.dodges<2){
            ps.dodgeRecovery=decay(ps.dodgeRecovery,dt);
            if(!ps.dodgeRecovery&&++ps.dodges<2)ps.dodgeRecovery=2;
        }
        if(soaring(who)||ps.executeLeft>0)return;
        if((flags&32)&&ps.dodges&&!ps.dodgeLeft){
            ps.dodgeFrom=party[who].p;
            ps.dodgeDir=move.length()>.1f?move.unit():party[who].dir*(-1.f);
            ps.evaded=false;
            ps.parryLeft=0;
            ps.dodgeLeft=DodgeDuration;
            if(ps.dodges--==2)ps.dodgeRecovery=2;
            ps.cancelCharge();
            emit(Evade,who,ps.dodgeFrom,ps.dodgeFrom+ps.dodgeDir*3.5f,1,-1);
        }else if((flags&64)&&!ps.parryRecovery&&!ps.dodgeLeft){
            // One parry window per press. Defense spells retain their own
            // cooldown, and a held bumper cannot reopen the parry window.
            ps.parryLeft=.25f;
            ps.parryRecovery=1;
        }
    }
    void perfectEscape(int who,V origin){
        auto& ps=player(who);
        if(ps.evaded||ps.dodgeLeft<DodgeDuration-.201f)return;
        ps.evaded=true;ps.riposte=4;
        ps.castMana=low(ps.maxMana,ps.castMana+12);
        emit(PerfectDodge,who,party[who].p,origin,1,-1);
    }
    void strain(Actor& e,int who,float amount){
        if(e.staggerLeft>0||e.entrySlot||glassBody(e)||regent(e))return;
        e.posture=low(1,e.posture+amount);
        if(e.posture<1)return;
        e.posture=0;
        e.staggerLeft=2.6f;e.stun=high(e.stun,e.staggerLeft);
        e.casting=e.moving=e.mind.swipeLeft=0;
        e.mind.followup=false;
        emit(Stagger,who,party[who].p,e.p,1,-1);
    }
    // Seconds on the input clock, independent of the slow world clock.
    // The relay permits two extra frames on the late side of each beat.
    static constexpr float CounterLead=1.05f, CounterBeat=.35f, CounterSpeed=.25f, CounterTolerance=.14f;
    static_assert(2*CounterTolerance+2.f/30.f<CounterBeat,"Online strike windows must not overlap");
    float counterLate()const{return CounterTolerance+(online?2.f/30.f:0.f);}
    float untilCounterBeat(int who)const{return player(who).counterChain.left-counterLate();}
    // Prompt bits carry a direction only on ticks without Use. Left,
    // right, up and down are physical directions, independent of look inversion.
    static constexpr int CounterMask=0x3c00;
    static constexpr int counterEdge(int direction){return direction<<10;}
    bool counterActive()const{
        for(int i=0;i<localPlayers;++i)if(player(i).counterChain.left>0)return true;
        return false;
    }
    void startCounter(int who,int id,float incoming){
        auto& ps=player(who);
        if(ps.counterChain.left>0||!targetAlive(id)||party[who].hp<=0)return;
        if(id!=MaxDead&&dead[id].type!=2)return;
        auto& c=ps.counterChain;
        c={};c.left=CounterLead+counterLate();c.source=id;c.round=dragon.round;
        c.count=id==MaxDead?(dragon.round>=5?6:5):(dead[id].maxHp>=600?4:3);
        c.incoming=incoming;
        c.moon=id==MaxDead&&court.moonOnly;
        // Do not advance the random stream used for enemy attacks and drops.
        const unsigned key=++ps.counterSerial*2654435761u+unsigned(id*17+who*71+wave);
        c.pattern[0]=1+int((key>>16)%4);
        for(int i=1;i<c.count;++i)c.pattern[i]=1+(c.pattern[i-1]+int((key>>(i*5))%3))%4;

    }
    void missCounter(int who,V source){
        auto& c=player(who).counterChain;
        // Settle the original hit once. LB can also cast a ward, and
        // the rhythm window grants invulnerability against other hits.
        // Neither should absorb the unearned share of this same attack.
        const float loss=incomingDamage(c.incoming)*(c.count-c.done)/c.count;
        emit(CounterMiss,who,party[who].p,source,loss,c.done,c.count);
        c={};
        applyHealthDamage(who,source,loss,false);
    }
    void advanceCounter(int who,float dt,int flags,int slot){
        auto& ps=player(who);
        auto& c=ps.counterChain;
        if(c.left<=0)return;
        const bool boss=c.source==MaxDead;
        const V from=party[who].p;
        if(party[who].hp<=0||!targetAlive(c.source)||soaring(who)||
           (boss&&(c.round!=dragon.round||c.moon!=court.moonOnly))){c={};return;}
        const V at=targetPoint(c.source);
        if((flags&(2|32))||slot==0||slot>1||(at-from).length()>36.f||!clear(from,at)){
            missCounter(who,at);return;
        }
        const int dir=(flags&CounterMask)>>10;
        c.left=decay(c.left,dt);
        if(!c.left||(dir&&(dir!=c.pattern[c.done]||untilCounterBeat(who)>CounterTolerance+.00001f))){
            missCounter(who,at);return;
        }
        ps.invulnerable=high(ps.invulnerable,.09f);
        if(!dir)return;
        const int beat=++c.done,count=c.count;
        const int id=c.source;
        // Earn the guardian's reflected strike in equal shares too.
        const float reflected=boss?2*c.incoming/count:0;
        if(beat==count)c={};
        else c.left+=CounterBeat; // Preserve the rhythm even after early/late hits.
        // Damage is committed one beat at a time. Never retarget if an
        // earlier hit (or a teammate) kills the original attacker.
        const float base=spell(0,who).power*primaryAttackAtLevel(ps.characterLevel);
        const float amount=base*(beat==count?3.f:beat==1?.6f:beat==2?.9f:1.05f);
        emit(CounterHit,who,from,at,float(beat),id,count);
        party[who].casting=.23f;
        if(boss)damageDragon(amount+reflected,true,who);
        else damage(dead[id],amount,true,who,at-from,.71f,0);
    }
    bool courtUnblockable()const{
        return court.move==Midnight||court.move==Starfall||court.move==Moonfall;
    }
    // Source indices identify real attackers. Environmental hazards are
    // evadeable but cannot generate a parry or reflect damage to a bystander.
    bool counterThreat(int who,V origin,float amount,int source){
        auto& ps=player(who);
        if(ps.dodgeLeft>0){perfectEscape(who,origin);return true;}
        if(source<0||!ps.parryLeft||ps.executeLeft>0||(source==MaxDead&&courtUnblockable()))return false;
        ps.parryLeft=0;
        ps.invulnerable=high(ps.invulnerable,.24f);
        emit(Parry,who,party[who].p,origin,1,-1);
        if(source==MaxDead){
            strainCourt(who,origin,.5f);
            startCounter(who,source,amount);
        }else{
            auto& e=dead[source];
            if(e.hp>0&&!e.pact){
                strain(e,who,1);
                startCounter(who,source,amount);
                if(e.type<2){
                    e.mind.shove=(e.p-party[who].p).unit()*1.15f;
                    e.mind.shoveLeft=ShoveTime;
                    // One timed tap completes the whole counter for a
                    // walker or runner. It never opens the rhythm track.
                    damage(e,spell(0,who).power*primaryAttackAtLevel(ps.characterLevel),
                           true,who,e.p-party[who].p,.71f);
                }
            }
        }
        return true;
    }
    void strainCourt(int who,V at,float amount){
        if(court.staggerLeft>0)return;
        court.posture=low(1,court.posture+amount);
        if(court.posture<1)return;
        court.posture=0;
        court.staggerLeft=2.6f;
        court.move=Still;court.marks=court.hits=0;
        dragonPhase(3,1.f);
        emit(Stagger,who,party[who].p,at,1,-1);
    }
    float guardianStrike(int who,V at,float amount,bool moon,int parts=0){
        const auto& ps=player(who);
        const bool direct=who==directCaster&&ps.autoLocked&&ps.target==MaxDead&&
                          (!twinsApart()||trackingMoon(who)==moon);
        const bool charged=who==directCaster&&directCharge&&(direct||parts!=0);
        if(!parts)parts=1<<(direct?ps.weakPoint:0);
        const float share=amount/markCount(parts);
        const float fraction=share/high(1,dragon.maxHp);
        float posture=0;
        for(int part=0;part<4;++part)if(parts&(1<<part)){
            if(part==3&&court.staggerLeft>0){amount+=1.4f*share;continue;}
            if((part==1||part==2)&&!(court.brokenMask&(1<<part))){
                court.strain[part-1]+=fraction;
                if(court.strain[part-1]>=.09f){
                    court.brokenMask|=1<<part;
                    emit(BreakPoint,who,party[who].p,at,1,part);
                }
                amount+=.25f*share;
            }
            posture+=fraction*(charged?5.f:part?3.6f:2.5f);
        }
        strainCourt(who,at,posture);
        return amount;
    }
