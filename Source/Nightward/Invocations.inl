    // The first four slots hold the latest cast and channel for each seat.
    // Older active spells run in independent slots, including repeat casts.
    static constexpr int CastSlots=256;
    struct Invocation {
        int code;
        V position,dir;
        float channel,life,attack,cooldown,flash;
    } calls[CastSlots];

    // Each client reconstructs this bounded instruction tape before invoking a
    // creation. An unfinished or invalid upload cannot edit an active creation.
    static constexpr int FirstCreation=38, LastCreation=117, MaxSteps=16;
    struct CreationStep {
        enum Op { Seek, Guard, Dash, Orbit, Wait, StrikeTarget, Burst, Frost, Pull,
                  Push, Chain, Heal, Shield, MarkTarget, Rain, Barrier, Fly, Pack, Reflect, Convert, Raise, SlowTime, Revive, Cataclysm };
        Op op;
        float seconds,strength,radius,impact;
    };
    struct Program {
        int id,count,art,health,mana,members;
        float duration;
        CreationStep steps[MaxSteps];
    } staging[4];
    struct Creation {
        Program program;
        int index,owner;
        double remaining;
        float hp;
        V target;
        bool resurrected;
        int member;
    } creations[CastSlots];

    #include "DivineEffects.inl"


    bool beginCreation(int who,int id,float duration,int art=0,int health=0,int mana=100,int members=1){
        if(who<0||who>=localPlayers)return false;
        auto& p=staging[who];
        p={};
        if(id<FirstCreation||id>LastCreation||health<0||mana<10||mana>100||mana%10||members<1||!(duration>=1&&duration<=120))return false;
        const int life[]={5,15,30,60,120,120,120,120,120,120};
        const int hp[]={50,100,200,350,500,750,1000,1500,2000,3000};
        const int pack[]={1,1,2,2,3,4,5,6,8,10};
        const int rank=mana/10-1;
        if(duration>life[rank]||health>hp[rank]||members>pack[rank])return false;
        p.id=id;p.art=art;p.mana=mana;p.health=health;p.duration=duration;p.members=members;
        return true;
    }
    bool creationStep(int who,int op,float seconds,float strength,float radius,float impact=-1){
        if(who<0||who>=localPlayers)return false;
        auto& p=staging[who];
        const int unlock[]={30,10,10,10,10,10,20,30,30,30,30,40,10,30,20,50,40,30,60,70,80,80,90,100};
        const int range[]={3,5,8,12,18,22,26,30,35,40};
        if(!p.id||p.count>=MaxSteps||op<0||op>CreationStep::Cataclysm||unlock[op]>p.mana||
           !(seconds>=.1f&&seconds<=8&&strength>=0&&strength<=100&&radius>=.25f&&(op==CreationStep::Wait||radius<=range[p.mana/10-1])&&radius<=40&&impact>=-1&&impact<=500)){
            p.id=0;
            return false;
        }
        p.steps[p.count++]={CreationStep::Op(op),seconds,strength,radius,impact};
        return true;
    }

    bool summonSees(V from,int id)const{
        if(id<0)return false;
        if(id>MaxDead?!treeHostile(id):!targetAlive(id))return false;
        return id<MaxDead?visibleEnemy(from,dead[id]):clear(from,targetPoint(id));
    }
    int summonNearest(V from,float radius,const bool* excluded=nullptr)const{
        int nearest=-1;
        float best=radius*radius;
        for(int i=0;i<=MaxDead+(inForest()?4:0);i++){
            if(excluded&&excluded[i])continue;
            const V gap=targetPoint(i)-from;
            if(gap.dot(gap)<=best&&summonSees(from,i)){
                best=gap.dot(gap);
                nearest=i;
            }
        }
        return nearest;
    }

    // Advanced packs converge on the threat nearest their caster, then
    // spread around it. Obstacles and attack range still apply per member.
    int packTarget(int slot,float radius)const{
        const auto& r=creations[slot];
        const V from=calls[slot].position;
        if(r.program.members>1&&r.program.mana>=60){
            const int id=summonNearest(party[r.owner].p,radius);
            if(id>=0&&(targetPoint(id)-from).length()<=radius&&summonSees(from,id))return id;
        }
        return summonNearest(from,radius);
    }

    void moveCreation(int slot,int who,const CreationStep& step,float dt){
        using Op=CreationStep;
        auto& c=calls[slot];
        auto& targetPointNow=creations[slot].target;
        const auto& hero=party[who];
        if(step.op==Op::Wait)return;
        const float stride=dt*(2+.1f*step.strength);
        V direction;
        float distance=stride;
        if(step.op==Op::Dash){
            // Fix the endpoint on entry. Dashing stops at a gate or wall.
            direction=(targetPointNow-c.position);
            distance=low(2*stride,direction.length());
        }else if(step.op==Op::Orbit){
            V radial=c.position-hero.p;
            if(radial.length()<.01f)radial=hero.dir;
            const V unit=radial.unit(),tangent={-unit.z,unit.x};
            targetPointNow=hero.p;
            direction=tangent+unit*clamp((step.radius-radial.length())*2,-3,3);
        }else{
            const int enemy=step.op==Op::Seek||step.op==Op::Fly||step.op==Op::Pack?
                packTarget(slot,step.radius):-1;
            const int member=creations[slot].member;
            const float wing=(member%2?1.f:-1.f)*((member+1)/2);
            const V guard=hero.p+hero.dir*1.3f+V{-hero.dir.z,hero.dir.x}*wing;
            targetPointNow=enemy>=0?targetPoint(enemy):step.op==Op::Guard?hero.p:guard;
            if(enemy>=0&&creations[slot].program.mana>=60&&creations[slot].program.members>1)
                targetPointNow=targetPointNow+V{-hero.dir.z,hero.dir.x}*clamp(.38f*wing,-1.75f,1.75f);
            direction=targetPointNow-c.position;
            const float range=step.op==Op::Guard?step.radius:enemy>=0?.9f:.2f;
            distance=low(stride,high(0,direction.length()-range));
        }
        if(direction.dot(direction)>.0001f)c.dir=direction.unit();
        // Bounded substeps keep even a fast dash on the near side of thin walls.
        const int slices=1+int(distance/.25f);
        for(int i=0;i<slices;i++)c.position=slide(c.position,c.dir*(distance/slices),.28f);
    }

    void creationEffect(int slot,int who,const CreationStep& step){
        using Op=CreationStep;
        auto& c=calls[slot];
        auto& aim=creations[slot].target;
        // Short steps trade power for cadence. Per-effect damage stays bounded
        // even when the whole program is a single repeating 100 ms strike.
        const float power=step.strength*.01f*low(1,step.seconds*2);
        const float radius=step.radius;
        c.flash=.3f;
        if(step.op==Op::Heal||step.op==Op::Shield){
            for(int i=0;i<partySize();i++){
                Actor& ally=party[i];
                if(ally.hp<=0||(ally.p-c.position).length()>radius||!clear(c.position,ally.p))continue;
                if(step.op==Op::Heal)ally.hp=low(ally.maxHp,ally.hp+power*10);
                else if(power>0){
                    ally.shield=high(ally.shield,40*power);
                    ally.shieldTime=high(ally.shieldTime,2.f);
                }
            }
            return;
        }
        if(step.op==Op::StrikeTarget||step.op==Op::Chain){
            bool visited[FirstKeeper+4]={};
            V from=c.position;
            float harm=step.impact>=0?step.impact:(step.op==Op::Chain?36:48)*power;
            for(int hop=0;hop<(step.op==Op::Chain?5:1);hop++){
                const int id=hop?summonNearest(from,low(radius,5),visited):packTarget(slot,radius);
                if(id<0)break;
                const V to=targetPoint(id);
                if(!hop){
                    aim=to;
                    if((to-c.position).length()>.01f)c.dir=(to-c.position).unit();
                }else emit(Beam,-1,from,to,1);
                visited[id]=true;
                if(harm>0)damageTarget(id,harm,true,who);
                from=to;harm*=.75f;
            }
            return;
        }
        if(step.op==Op::Rain){
            const int id=packTarget(slot,high(radius,18));
            aim=id>=0?targetPoint(id):travel(c.position,c.dir*8,.28f);
        }
        if(power<=0)return;
        // Movement and waiting both count toward a single delayed burst.
        // Earlier effects and repeating programs keep normal per-pulse damage.
        const auto& runtime=creations[slot];
        const auto& program=runtime.program;
        float burstDamage=32;
        if(step.op==Op::Burst&&runtime.index==program.count-1){
            float delay=0;
            for(int i=0;i<runtime.index;++i){
                if(program.steps[i].op>Op::Wait){delay=0;break;}
                delay+=program.steps[i].seconds;
            }
            if(program.duration<=delay+step.seconds+.001f)burstDamage=clamp(delay*32,32,120);
        }
        for(int id=0;id<=MaxDead+(inForest()?4:0);id++){
            if((targetPoint(id)-aim).length()>radius||!summonSees(aim,id))continue;
            if(step.op==Op::MarkTarget){
                if(id<MaxDead){
                    auto& v=dead[id];
                    v.amp=high(v.hex>0?v.amp:1,1+.45f*power);
                    v.hex=high(v.hex,4*power);
                }else if(id==MaxDead){
                    dragon.amp=high(dragon.hex>0?dragon.amp:1,1+.45f*power);
                    dragon.hex=high(dragon.hex,4*power);
                }
                continue;
            }
            if(id<MaxDead){
                auto& v=dead[id];
                if(step.op==Op::Frost)v.stun=high(v.stun,.9f*power);
                if((step.op==Op::Push||step.op==Op::Pull)&&!v.entrySlot){
                    V delta=v.p-aim;
                    const float push=5*power;
                    const float magnitude=step.op==Op::Push?push:-low(push,high(0,delta.length()-.4f));
                    v.p=avoidLair(v.p,travel(v.p,delta.unit()*magnitude));
                }
            }
            const float base=step.op==Op::Burst?burstDamage:step.op==Op::Rain?24:step.op==Op::Frost?12:8;
            damageTarget(id,step.impact>=0?step.impact:base*power,true,who);
        }
    }

    void tickCreation(int slot,int who,float dt){
        auto& c=calls[slot];
        auto& runtime=creations[slot];
        // Ticks can straddle a command boundary. Carry the remaining movement
        // time into the next command and apply discrete effects only on entry.
        // A normal simulation tick is at most 1/30 s and each op lasts >= .1 s.
        for(int slice=0;slice<2&&dt>.000001f;slice++){
            const bool enter=c.attack<=.000001f;
            if(enter)runtime.index=(runtime.index+1)%runtime.program.count;
            const auto& step=runtime.program.steps[runtime.index];
            if(enter){
                c.attack=step.seconds;
                runtime.target=c.position;
                if(step.op==CreationStep::Dash)runtime.target=c.position+c.dir*step.radius;
                if(step.op>=CreationStep::StrikeTarget&&step.op<CreationStep::Barrier)creationEffect(slot,who,step);
            }
            const float amount=low(dt,c.attack);
            if(step.op<CreationStep::Wait||step.op==CreationStep::Fly||step.op==CreationStep::Pack)
                moveCreation(slot,who,step,amount);
            if(step.op>=CreationStep::Reflect)divineEffect(slot,who,step,amount,enter);
            if(step.op==CreationStep::Barrier){
                const auto& hero=party[who];
                runtime.target=c.position=hero.p;
                c.dir=hero.dir;
                for(auto& e:dead){
                    if(e.hp<=0||e.entrySlot||e.pact)continue;
                    const V delta=e.p-hero.p;
                    const float distance=delta.length();
                    if(distance>=step.radius||!clear(hero.p,e.p))continue;
                    const V outward=distance>.001f?delta.unit():hero.dir;
                    const float force=low(step.radius-distance,amount*(6+.18f*step.strength));
                    e.p=avoidLair(e.p,travel(e.p,outward*force));
                }
            }
            c.attack-=amount;dt-=amount;
        }
    }

    bool canInvoke(int who)const{
        return who>=0&&who<localPlayers&&party[who].hp>0&&!over&&!won&&!dialogue&&
            duelPhase!=1&&duelPhase!=3&&!soaring(who)&&!descending()&&!whaleScene()&&!courtScene()&&!volcanoMovie()&&!(map==2&&forestMovie());
    }
    bool protectedByBarrier(int who)const{
        for(int i=0;i<CastSlots;i++){
            const auto& r=creations[i];
            if(calls[i].code>=FirstCreation&&r.owner==who&&
               r.program.steps[r.index<0?0:r.index].op==CreationStep::Barrier)return true;
        }
        return false;
    }

    // A guardian with finite HP can intercept damage to its own wizard.
    // A distant, obstructed or already exhausted guardian cannot absorb it.
    float interceptDamage(int who,float amount){
        for(int i=0;i<CastSlots&&amount>0;i++){
            auto& r=creations[i];
            auto& c=calls[i];
            if(c.code<FirstCreation||r.owner!=who||r.hp<=0)continue;
            const V hero=party[who].p;
            if((c.position-hero).length()>6||!clear(c.position,hero))continue;
            const float absorbed=low(amount,r.hp);
            amount-=absorbed;r.hp-=absorbed;
            if(r.hp<=0){rememberGuardian(i);c.code=c.life=0;}
        }
        return amount;
    }

    // The wire carries a design, never resolved stats or a peer's level.
    // The client resolves it with Server/power.mjs, then we enforce the
    // caster's current ceiling even on an untrusted or stale selection.
    int godLevel(int who)const{
        return training?19:who>=0&&who<localPlayers?player(who).characterLevel:1;
    }

    bool retainCast(int who){
        if(calls[who].code<FirstCreation)return true;
        for(int i=4;i<CastSlots;i++)if(!calls[i].code){
            calls[i]=calls[who];calls[i].channel=0;
            creations[i]=creations[who];
            return true;
        }
        return false;
    }
    void invoke(int who,int code){
        if(who<0||who>=localPlayers||code<0||code>LastCreation)return;
        auto& call=calls[who];
        if(!code){call.channel=0;return;}
        if(!canInvoke(who)||call.cooldown>0)return;
        if(code==37){
            if(!call.channel)call.channel=10;
            return;
        }
        const auto& hero=party[who];
        auto& manaAvailable=player(who).castMana;
        if(code>=FirstCreation){
            auto& p=staging[who];
            if(code!=p.id||!p.count)return;
            const int cost=p.mana;
            if(cost>10*((godLevel(who)+1)/2))return;
            int needed=p.members-1+(call.code>=FirstCreation);
            for(int i=4;needed&&i<CastSlots;i++)if(!calls[i].code)--needed;
            if(needed)return;
            if(manaAvailable<cost||!retainCast(who))return;
            manaAvailable-=cost;
            // Keep a hovering companion out of the reticle. A direct attack
            // or forward dash still starts along the player's aim.
            V offset=hero.dir*2.35f;
            const auto first=p.steps[0].op;
            if(first==CreationStep::Guard||first==CreationStep::Orbit||first==CreationStep::Seek||first==CreationStep::Wait){
                const V side=V{-hero.dir.z,hero.dir.x}*1.65f;
                if(clear(hero.p,hero.p+offset+side,.28f))offset=offset+side;
                else if(clear(hero.p,hero.p+offset-side,.28f))offset=offset-side;
            }
            const V start=first==CreationStep::Barrier?hero.p:travel(hero.p,offset,.28f);
            int freeSlot=4;
            for(int member=0;member<p.members;member++){
                int slot=who;
                if(member){
                    while(calls[freeSlot].code)++freeSlot;
                    slot=freeSlot++;
                }
                const float wing=(member%2?1.f:-1.f)*((member+1)/2);
                const V point=member?travel(start,V{-hero.dir.z,hero.dir.x}*(wing*1.15f),.28f):start;
                creations[slot]={p,-1,who,p.duration,float(p.health)/p.members,point,false,member};
                calls[slot]={code,point,hero.dir,0,p.duration,0,0,0};
            }
            p.id=0;
            return;
        }
        const bool meteor=code%3==0;
        const int cost=meteor?15:20;
        if(manaAvailable<cost||!retainCast(who))return;
        manaAvailable-=cost;
        call={code,hero.p,hero.dir,0,meteor?1.6f:16.f,meteor?.95f:0,8,0};
        if(!meteor)call.position=travel(hero.p,hero.dir*2.7f+V{-hero.dir.z,hero.dir.x}*.9f,.28f);
        if(meteor){
            // Snap toward a visible target in front, otherwise hit open ground.
            call.position=travel(hero.p,hero.dir*11.f);
            float best=25;
            for(int id=0;id<=MaxDead;id++)if(targetAlive(id)){
                const V point=targetPoint(id),delta=point-hero.p;
                const float d=delta.length(),cost=d+10*(1-delta.unit().dot(hero.dir));
                if(cost<best&&delta.dot(hero.dir)>.6f*d&&clear(hero.p,point)){
                    best=cost;call.position=point;
                }
            }
        }
    }
    void tickCalls(float dt){
        for(int slot=0;slot<CastSlots;slot++){
            auto& c=calls[slot];
            if(slot>=4&&!c.code)continue;
            const int who=slot<4?slot:creations[slot].owner;
            if(who>=localPlayers){c={};continue;}
            c.cooldown=decay(c.cooldown,dt);
            if(party[who].hp<=0){c.channel=c.life=0;c.code=0;continue;}
            c.channel=decay(c.channel,dt);
            if(!c.code)continue;
            c.flash=decay(c.flash,dt);
            if(c.code>=FirstCreation){
                tickCreation(slot,who,low(c.life,dt));
                auto& remaining=creations[slot].remaining;
                remaining-=dt;
                c.life=float(remaining);
                if(c.life<.00001f){c.life=0;c.code=0;}
                continue;
            }
            c.life=decay(c.life,dt);
            if(!c.life){c.code=0;continue;}
            const int form=(c.code-1)%3,aspect=(c.code-1)/12;
            const bool falling=form==2;
            const float previous=c.attack;
            c.attack=decay(c.attack,dt);
            if(falling&&(previous<=0||c.attack>0))continue;
            const auto hit=[&](int id,float power){
                const int element=((c.code-1)/3)%4;
                if(element==1)power*=1.15f;
                if(id==MaxDead){damageDragon(power,true,who);return;}
                auto& victim=dead[id];
                if(element==0)victim.stun=high(victim.stun,falling?1.4f:.2f);
                if(element==3){victim.hex=high(victim.hex,2);victim.amp=high(victim.amp,1.12f);}
                if(element==2&&!falling)for(auto& other:dead){
                    if(&other==&victim||other.hp<=0||(other.p-victim.p).length()>4||!clear(victim.p,other.p))continue;
                    emit(Beam,who,victim.p,other.p,1);
                    damage(other,power*.45f,true,who);
                    break;
                }
                damage(victim,power,true,who);
            };
            int nearest=-1;
            float reach=falling?(aspect==2?7.f:5.f):15.f;
            for(int id=0;id<=MaxDead;id++)if(targetAlive(id)){
                const V point=targetPoint(id);
                const float d=(point-c.position).length();
                if(d>reach||!clear(c.position,point))continue;
                if(falling)hit(id,aspect==1?120:90);
                else {reach=d;nearest=id;}
            }
            if(falling){c.flash=.65f;emit(Pulse,who,c.position,{},reach);continue;}
            const auto& hero=party[who];
            if((c.position-hero.p).length()>21){c.position=hero.p;continue;}
            const V formation=hero.p+hero.dir*2.3f+V{-hero.dir.z,hero.dir.x}*.9f;
            const V follow=clear(hero.p,formation,.28f)?formation:hero.p;
            const V delta=(nearest<0?follow:targetPoint(nearest))-c.position;
            if(nearest<0&&delta.length()<.8f)c.dir=hero.dir;
            else if(delta.length()>.1f)c.dir=delta.unit();
            const float stop=nearest<0?.5f:form==1?4.f:1.25f;
            if(delta.length()>stop)c.position=slide(c.position,c.dir*(dt*(aspect==0?9:6)),.28f);
            else if(nearest>=0&&!c.attack){
                c.attack=aspect==0?.55f:.8f;c.flash=.27f;
                hit(nearest,aspect==1?30:19);
                if(aspect==2)for(auto& e:dead)if(e.hp>0&&(&e!=dead+nearest)&&
                    (e.p-c.position).length()<3&&clear(c.position,e.p))damage(e,9,true,who);
            }
        }
    }
