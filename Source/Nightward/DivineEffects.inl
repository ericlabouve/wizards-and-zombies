    // High-tier commands share the same deterministic simulation as ordinary
    // spells. Timers advance in combat time only, including for fallen bodies.
    struct FallenZombie {
        V p;
        float time;
        int type;
    } fallen[MaxDead];
    int fallenCursor;
    struct FallenGuardian {
        Invocation call;
        Creation runtime;
    } lostGuardians[4];
    float reflectStrength[4],rescueRest[4],terrainReturnRest[4],dragonSlow;
    void rememberGuardian(int slot){
        const auto& r=creations[slot];
        if(!r.resurrected&&r.remaining>0)lostGuardians[r.owner]={calls[slot],r};
    }
    void rememberFallen(const Actor& e){
        if(e.type>2||e.pact)return;
        fallen[fallenCursor]={entryLootSpot(e),20.f,e.type};
        fallenCursor=(fallenCursor+1)%MaxDead;
    }
    void releasePact(Actor& e){
        if(e.pact==2){e={};return;}
        // Conversion is temporary. The original enemy, with its original
        // health and reward, rejoins the horde after the charm ends.
        e.pact=0;e.pactRest=3;e.pactTime=e.pactPower=e.casting=e.moving=0;
        e.attack=.65f;e.mind.victim=-1;e.mind.check=e.mind.notice=0;
    }
    void prepareDivine(float dt){
        dragonSlow=0;
        for(int i=0;i<localPlayers;i++){
            reflectStrength[i]=0;
            rescueRest[i]=decay(rescueRest[i],dt);
            terrainReturnRest[i]=decay(terrainReturnRest[i],dt);
            auto& fallenAlly=lostGuardians[i];
            if(fallenAlly.call.code){
                fallenAlly.runtime.remaining-=dt;
                if(party[i].hp<=0||fallenAlly.runtime.remaining<=0)fallenAlly={};
            }
        }
        for(auto& body:fallen)body.time=decay(body.time,dt);
        for(auto& e:dead)if(e.hp>0){
            e.slow=0;
            e.pactRest=decay(e.pactRest,dt);
            if(e.pact){
                e.pactTime=decay(e.pactTime,dt);
                if(party[e.pactOwner].hp<=0||e.pactTime<=.00001f)releasePact(e);
            }
        }
    }
    void divineSnapshot(float* output)const{
        // The live renderer only has 44 zombie rows even in the horde stress
        // fixture. Keep these slots independent of the enlarged test roster.
        for(int i=0;i<MaxDead&&i<44;i++){
            const auto& e=dead[i];
            output[3600+i]=e.hp<=0?0:e.pact?float(e.pact):e.slow>0?-1:0;
        }
        for(int i=0;i<4;i++){
            output[3644+i]=reflectStrength[i];
            output[3648+i]=lostGuardians[i].call.code?lostGuardians[i].runtime.program.art:0;
        }
    }

    // An environmental hit has no matching creature. Don't invent a target
    // for it, and never reflect a reflected spell back into Aster's mirror.
    float reflectIncoming(int who,V origin,float amount){
        const float returned=amount*reflectStrength[who];
        int source=-1;
        for(int i=0;i<=MaxDead+(inForest()?4:0);i++){
            if(i>MaxDead?!treeHostile(i):!targetAlive(i))continue;
            const V gap=targetPoint(i)-origin;
            if(gap.dot(gap)<.000001f){source=i;break;}
        }
        if(source<0)return amount;
        if(source!=MaxDead||!adventure||mirrorActive<=0){
            damageTarget(source,returned,true,who);
            if(returned>=1)emit(Beam,-1,party[who].p,origin,1);
        }
        return high(0,amount-returned);
    }

    bool raiseGuardian(int who,V from,float radius,float strength,V& aim){
        auto& lost=lostGuardians[who];
        if(!lost.call.code||(lost.call.position-from).length()>radius||
           !clear(from,lost.call.position))return false;
        for(int i=4;i<CastSlots;i++)if(!calls[i].code){
            auto& r=creations[i];
            r=lost.runtime;r.resurrected=true;
            r.hp=high(1,r.program.health*strength/r.program.members);
            auto& c=calls[i];
            c=lost.call;c.life=float(r.remaining);c.channel=0;
            aim=c.position;lost={};
            emit(Beam,-1,from,aim,1);
            return true;
        }
        return false;
    }
    void recruit(int who,bool raise,V from,float radius,float power,float life,V& aim){
        if(raise&&raiseGuardian(who,from,radius,power,aim))return;
        const int kind=raise?2:1;
        int count=0;
        for(const auto& e:dead)if(e.hp>0&&e.pact==kind&&e.pactOwner==who)count++;
        if(count>=(raise?4:3))return;
        Actor* ally=nullptr;
        float best=radius*radius;
        if(raise){
            // Do not deduct from pending, increment living, or grant a second
            // kill reward. Consume the body only if there is a free actor slot.
            FallenZombie* found=nullptr;
            for(auto& body:fallen)if(body.time>0){
                const V d=body.p-from;
                if(d.dot(d)<=best&&clear(from,body.p)){
                    found=&body;best=d.dot(d);
                }
            }
            if(!found)return;
            for(auto& e:dead)if(e.hp<=0){ally=&e;break;}
            if(!ally)return;
            *ally={};ally->type=found->type;ally->p=rimSafe(found->p,.41f);
            ally->hp=ally->maxHp=100;ally->dir=party[who].dir;
            found->time=0;
        }else{
            for(auto& e:dead){
                if(e.hp<=0||e.pact||e.pactRest>0||e.entrySlot||e.type>2)continue;
                const V d=e.p-from;
                if(d.dot(d)<=best&&clear(from,e.p)){
                    best=d.dot(d);ally=&e;
                }
            }
            if(!ally)return;
            for(int i=0;i<localPlayers;i++){
                auto& ps=player(i);
                if(ps.target==int(ally-dead)){ps.target=-1;ps.autoLocked=false;}
            }
        }
        ally->pact=kind;ally->pactOwner=who;ally->pactPower=power;
        ally->pactTime=low(life,raise?6+12*power:4+8*power);
        ally->mind.victim=-1;ally->mind.shoveLeft=0;
        ally->hex=ally->stun=ally->attack=ally->casting=0;
        aim=ally->p;emit(Beam,-1,from,aim,1);
    }

    void advancePacts(float dt){
        // Focus each caster's squad on the same visible threat, with a
        // deterministic fallback when a gate or pillar separates the group.
        int focus[4]={-1,-1,-1,-1};
        for(int i=0;i<MaxDead;i++){
            auto& e=dead[i];
            if(e.hp<=0||!e.pact)continue;
            const int owner=e.pactOwner;
            const auto& caster=party[owner];
            int& id=focus[owner];
            if(id<0||!summonSees(e.p,id)||(targetPoint(id)-e.p).length()>18)
                id=summonNearest(e.p,18);
            const V goal=id>=0?targetPoint(id):caster.p;
            const V gap=goal-e.p;
            const float distance=gap.length();
            const float reach=id<0?2.f:id==MaxDead?4.f:e.type==2?2.3f:1.65f;
            e.attack=decay(e.attack,dt);e.casting=decay(e.casting,dt);
            e.hurt=decay(e.hurt,dt);e.moving=0;
            if(distance>.001f)e.dir=gap.unit();
            if(distance>reach){
                const V p=e.p;
                const V dir=pursue(p,goal,id<0?&partyRoutes[owner]:nullptr);
                e.p=slide(p,dir*low(distance-reach,dt*(4+2*e.pactPower)));
                e.moving=(e.p-p).length()>.00001f?1.f:0.f;
                e.dir=dir;
            }else if(id>=0&&e.attack<=0){
                e.casting=.38f;e.attack=.95f;
                damageTarget(id,(e.type==2?36.f:24.f)*e.pactPower,true,owner);
                if(storyMoving())return;
            }
        }
    }

    void divineEffect(int slot,int who,const CreationStep& step,float dt,bool enter){
        using Op=CreationStep;
        auto& c=calls[slot];
        auto& aim=creations[slot].target;
        const float power=clamp(step.strength*.01f,0,1);
        if(!power)return;
        if(enter)c.flash=.3f;
        if(step.op==Op::Reflect){
            aim=c.position=party[who].p;c.dir=party[who].dir;
            reflectStrength[who]=high(reflectStrength[who],power);
        }else if(step.op==Op::Convert||step.op==Op::Raise){
            if(enter)recruit(who,step.op==Op::Raise,c.position,step.radius,power,c.life,aim);
        }else if(step.op==Op::Revive){
            if(!enter||rescueRest[who]>0)return;
            int down=-1;
            float nearest=step.radius;
            for(int i=0;i<localPlayers;i++)if(i!=who&&party[i].hp<=0){
                const float distance=(party[i].p-c.position).length();
                if(distance<=nearest&&clear(c.position,party[i].p)){nearest=distance;down=i;}
            }
            if(down>=0){
                reviveHuman(down,false);
                auto& ally=party[down];
                ally.hp=ally.maxHp*(.25f+.75f*power);rescueRest[who]=12;
                aim=ally.p;emit(Beam,-1,c.position,aim,1);
            }
        }else if(step.op==Op::SlowTime||step.op==Op::Cataclysm){
            const bool terrain=step.op==Op::Cataclysm;
            for(int id=0;id<=MaxDead+(inForest()?4:0);id++){
                const V d=targetPoint(id)-c.position;
                if(d.dot(d)>step.radius*step.radius||!summonSees(c.position,id))continue;
                if(id<MaxDead)dead[id].slow=high(dead[id].slow,power*(terrain?.35f:.75f));
                if(!terrain&&id==MaxDead&&!adventure)dragonSlow=high(dragonSlow,.4f*power);
                // Aster's mirror inflicts a minimum per projectile. Consolidate
                // a continuous stream into half-second volleys while it is up.
                if(terrain&&id==MaxDead&&adventure&&mirrorActive>0){
                    if(terrainReturnRest[who]<=0){
                        reflectSpell(who,-1,60*power);terrainReturnRest[who]=.5f;
                    }
                }else if(terrain)damageTarget(id,120*dt*power,true,who);
                if(storyMoving())return;
            }
        }
    }
