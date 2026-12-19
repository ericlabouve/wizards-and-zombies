// CPU companions support one living wizard each in co-op. Steering is sampled
// less often than movement, even when the party is surrounded.
    struct AllyPlan { V velocity; float rethink; int escort; };
    AllyPlan allies[4];
#include "OrreryAllies.inl"

    V allyVelocity(int i,int escort,V previous)const{
        const Actor& a=party[i];
        const Actor& lead=party[escort];
        const V right={-lead.dir.z,lead.dir.x};
        V goal=lead.p+right*(i==1?-3.6f:i==2?3.6f:1.6f)+lead.dir*(i==3?-3.4f:.45f);
        // Keep the formation on the same side of partitions as the human.
        if(!inBounds(goal)||!accessible(goal)||!clear(lead.p,goal,.405f))goal=lead.p;
        const float gap=(goal-a.p).length();
        const V follow=gap>1?pursue(a.p,goal):V{};
        const float pace=gap>6?7.f:4.2f;
        V threats[MaxDead];
        float radii[MaxDead];
        int count=0;
        for(const auto& enemy:dead){
            if(enemy.hp<=0||enemy.pact||enemy.entrySlot||enemy.stun>.35f)continue;
            const float safe=(enemy.type==2?3.5f:2.9f)+low(1.25f,enemy.speed*.25f)+(a.hp<45?.85f:0);
            const V d=enemy.p-a.p;
            if(d.dot(d)>(safe+1.5f)*(safe+1.5f)||!clear(a.p,enemy.p))continue;
            threats[count]=enemy.p;
            radii[count++]=safe;
        }
        const bool sea=map==4&&!training;
        const OrreryDodge dodge=sea?readOrrery(i):OrreryDodge{};
        const bool fire=!sea&&(dragon.state==4||dragon.state==5);
        const bool claws=!sea&&dragon.round>=4&&dragonTarget()&&(a.p-dragon.p).length()<7*dragonPace();
        const bool closeCourt=sea&&dragonTarget()&&(a.p-dragon.p).length()<2*dragon.scale+2;
        if(!count&&!fire&&!claws&&!closeCourt&&!dodge.active())return follow*pace;

        // Compare a short step in each direction, including holding position.
        // A wall blocks a dodge. A threatened caster can strafe and still fire.
        const V momentum=previous.unit();
        const V waypoint=a.p+follow*low(gap,2.f);
        float best=1e9f;
        V choice={};
        auto consider=[&](V heading){
            V p=a.p+heading*1.4f;
            if(!inBounds(p)||!clear(a.p,p,.405f)||(sea&&!accessible(p)))return;
            float score=(p-waypoint).length()-heading.dot(momentum)*.32f;
            for(int j=0;j<count;j++){
                float risk=high(0,radii[j]-(p-threats[j]).length());
                score+=risk*risk*3.f;
            }
            if(closeCourt)score+=high(0,2*dragon.scale-(p-dragon.p).length())*3.f;
            if(dodge.active()){
                score+=28*orreryRisk(dodge,i,p);
                // Prefer a clear shot when both routes get us out in time.
                if(dodge.move&&((p-dragon.p).length()>18||!clear(p,dragon.p)))score+=1.7f;
                // Share shelter without crowding the human's line of fire.
                for(int k=0;k<partySize();k++)if(k!=i&&party[k].hp>0)
                    score+=high(0,1.45f-(p-party[k].p).length())*2.5f;
            }
            if(claws)score+=high(0,5.6f*dragonPace()-(p-dragon.p).length())*6.f;
            if(fire&&inFire(p)){
                // Even inside a wide cone, move towards its nearest side.
                const V d=p-dragon.p;
                score+=40.f-3*absVal(d.x*dragon.aim.z-d.z*dragon.aim.x);
            }
            if(score<best){best=score;choice=heading;}
        };
        consider({});
        for(V heading:bearings)consider(heading);
        return choice*(dodge.active()?7.f:a.hp<45?high(5.6f,pace):pace);
    }

    void allyAI(int i,float dt){
        if(i<localPlayers||i>=partySize())return;
        Actor& a=party[i];
        AllyPlan& plan=allies[i];
        if(a.hp<=0){
            plan={};a.casting=a.moving=0;
            const V rescue=party[closestHuman(a.p)].p;
            a.returnTime-=dt*((rescue-a.p).length()<2.8f&&clear(a.p,rescue)?4:1);
            if(a.returnTime<=0){a.hp=65;emit(Rescue,i,a.p,{});}
            return;
        }
        int escort=localPlayers==2?i-2:0;
        if(localPlayers==2&&party[escort].hp<=0)escort=1-escort;
        plan.rethink-=dt;
        if(plan.rethink<=0||plan.escort!=escort){
            plan.escort=escort;
            plan.velocity=allyVelocity(i,escort,plan.velocity);
            plan.rethink=.14f+.01f*i;
        }
        const V before=a.p;
        a.p=slide(a.p,plan.velocity*(dt*a.boost));
        const V movement=a.p-before;
        a.moving=movement.dot(movement)>.000001f?1.f:0.f;
        if(a.moving&&a.casting<=0)a.dir=movement.unit();

        if(a.attack>0||hordeFrozen())return;
        const float power=22+wave*2;
        int target=-1;
        float best=1e6f;
        bool danger=false;
        for(int j=0;j<MaxDead;j++){
            const Actor& e=dead[j];
            if(e.hp<=0)continue;
            const float d=(a.p-e.p).length();
            if(d>18)continue;
            const float toPlayer=(party[closestHuman(e.p)].p-e.p).length();
            const bool close=!e.entrySlot&&e.stun<=.35f;
            const bool urgent=close&&(d<3.f||toPlayer<3.f);
            // Peel active threats off either player before aiming at distant
            // or frozen targets. Prefer finishing a foe in the same group.
            const float score=d*.55f+toPlayer*.45f-(urgent?20.f:0.f)
                              -(e.hp<=power?2.f:0.f)+(close?0.f:3.f)
                              +4.f*e.hp/high(1.f,e.maxHp);
            if(score<best&&visibleEnemy(a.p,e)){best=score;target=j;danger=urgent;}
        }
        bool moon=false;
        if(dragonTarget()){
            const float d=(a.p-dragon.p).length();
            if(d<=18&&d<best&&clear(a.p,dragon.p)){target=MaxDead;best=d;}
            if(nativeShore&&twinsApart()){
                const float m=(a.p-court.twin).length();
                if(m<=18&&m<best&&clear(a.p,court.twin)){target=MaxDead;moon=true;}
            }
        }
        if(target<0){a.attack=.12f;return;}
        const V point=moon?court.twin:targetPoint(target);
        if((point-a.p).length()>.01f)a.dir=(point-a.p).unit();
        a.casting=.36f;
        a.attack=(danger?.8f:1.15f)+roll(36)*.01f;
        emit(Beam,i,a.p,point,.7f);
        if(moon)damageDragon(power,false,i,-1,true);
        else damageTarget(target,power,false,i);
    }

    // The private relay has human seats only. In solo play the simulation
    // remains stopped at defeat until the client completes the soul flight.
    bool canTakeBody(int host)const{
        return nativeCombat&&!online&&localPlayers==1&&over&&!won&&party[0].hp<=0&&
            host>0&&host<partySize()&&party[host].hp>0&&party[host].maxHp>0;
    }
    // Proximity sets the initial highlight only. Every living CPU is eligible.
    int soulHost()const{
        int best=-1;
        float score=0;
        for(int i=1;i<partySize();++i){
            const auto& a=party[i];
            if(!canTakeBody(i))continue;
            const float weight=(a.p-party[0].p).length()+(clear(party[0].p,a.p)?0.f:1000.f);
            if(best<0||weight<score){best=i;score=weight;}
        }
        return best;
    }
    bool takeBody(int host){
        if(!canTakeBody(host))return false;
        const int last=partySize()-1;
        const float life=party[host].hp/party[host].maxHp;
        if(mounted(0)){centaur.parked=party[0].p;centaur.riding=false;}
        party[0]=party[host];
        party[0].maxHp=capacityAtLevel(characterLevel);
        party[0].hp=party[0].maxHp*clamp(life,0,1);
        party[0].moving=party[0].casting=party[0].hurt=party[0].returnTime=0;
        party[0].boost=1;party[0].boostTime=0;
        // Compact the CPU slots so normal companion revival, healing and
        // travel to another zone can never recreate a spent body.
        party[host]=party[last];party[last]={};
        allies[host]=allies[last];allies[last]={};
        ++spentBodies;
        for(auto& route:partyRoutes)route.valid=false;
        for(auto& e:dead){
            if(e.mind.victim==host)e.mind.victim=0;
            else if(e.mind.victim==last)e.mind.victim=host;
        }
        // Zones resolve spell slots through their owner's current school.
        // End the previous wizard's lingering casts before changing schools.
        for(auto& z:zones)if(z.owner==0)z={};
        calls[0]={};manta[0]={};reflectStrength[0]=0;
        cancelCharge();shotMarks=0;shotCharge=0;
        autoLocked=false;target=-1;lock=windup=recovery=0;
        invulnerable=2.f;alertHandsFor=1.15f;
        over=false;eventCount=0;
        return true;
    }
