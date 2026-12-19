#pragma once
#include <cmath>
#include "Simulation.h"

// Native counterpart of Web/skyRace.js. Distances are metres in the frame of
// the course tangent. d is positive ahead of the riders, y is above the track.
namespace Night {
struct Stormflight {
    static constexpr float ChaseSeconds=150;
    static constexpr float StartingGap=530, ChaseSpeed=38, CruiseSpeed=46;
    enum Stage { Portal, Summit, Race, Aster, Summon, Dragon, Crash, Lost, Victory, Defeat };
    struct Input {
        float x=0, y=0;
        bool drift=false, cast=false, guard=false, special=false;
        int slot=-1;
    };
    struct AirSentry {
        bool active=false;
        int ammo=0,slot=0;
        double elapsed=0,next=0,shotTime=-1,flight=0;
    };
    struct Rider {
        AirSentry sentry;
        int impactIndex=0;
        // The sentry and a player's own projectile can land on one tick.
        // Keep both schools of feedback across batched relay frames. A zero
        // means inactive, since combat advances the clock before casting.
        float effectAt[10]{};
        float x=0, y=2, vx=0, vy=0, speed=32, hp=100, maxHp=100, bank=0, drift=0, turbo=0;
        float guard=0, shield=0, shieldTime=0, hit=0, cast=0, cooldown[10]{}, regen=0, slow=0;
        float mana=100, maxMana=100, haste=0, boostRate=1;
        int wizard=0, learned=7, level=1, equipped=2, lastSlot=0;
        bool locked=false;
        bool knows(int slot) const {return slot>=0&&slot<10&&(learned&(1<<slot));}
        const Spell& spell(int slot) const {return roster[wizard].spells[slot];}
        void cycle(int direction){
            for(int n=0;n<8;++n){
                equipped=2+(equipped-2+direction+8)%8;
                if(knows(equipped))break;
            }
        }
    };
    struct Target {
        float x=0, y=3, d=65, hp=2760, maxHp=2760, hit=0;
        float slow=0, penalty=0, hex=0, amp=1;
    };
    struct Object {
        float x=0, y=0, d=0, r=0, warning=0, aimX=0, aimY=0;
        bool active=false, fire=false, tracking=false;
        int player=0,slot=0;
    };
    Stage stage=Portal;
    int count=1;
    float age=0, time=0, distance=0, gap=StartingGap, turn=0;
    bool timedOut=false;
    static constexpr int MaxRiders=4;
    Rider players[MaxRiders]{};
    Target target;
    Object clouds[8]{}, bolts[8]{}, shots[16]{};

    bool flying() const { return stage==Race || stage==Aster || stage==Dragon; }
    float pathX(float d) const { return east(distance+d)-originX-slopeX*forwardOffset(d); }
    float pathY(float d) const { return altitude(distance+d)-originY-slopeY*forwardOffset(d); }
    void start(int seats,bool showPortal,const Simulation* game=nullptr){
        *this=Stormflight{};
        count=seats>=1&&seats<=MaxRiders?seats:1;
        if(game)for(int i=0;i<count;++i){
            auto& rider=players[i];
            const auto& profile=game->player(i);
            rider.wizard=game->party[i].type;
            rider.learned=profile.learned;
            rider.level=profile.characterLevel;
            rider.hp=rider.maxHp=game->party[i].maxHp;
            rider.mana=rider.maxMana=profile.maxMana;
        }
        for(int i=0;i<count;++i)players[i].x=(i-.5f*(count-1))*(count==4?3.6f:4.5f);
        stage=showPortal?Portal:Summit;
        followTrack();
        while(nextCloud<165)cloudLine(nextCloud);
    }
    void step(float dt,const Input* inputs,bool skip=false){
        if(stage==Victory||stage==Defeat||!std::isfinite(dt)||dt<0)return;
        if(!flying()){
            age+=dt;
            switch(stage){
                case Portal: if(skip||age>=4.42f)enter(Summit); break;
                case Summit: if(skip||age>=10)enter(Race); break;
                case Summon: if(skip||age>=4.5f)enter(Dragon); break;
                case Crash: if(skip||age>=9)enter(Victory); break;
                case Lost: if(skip||age>=4.6f)enter(Defeat); break;
                default: break;
            }
            return;
        }
        if(dt<=0)return;
        const Input idle[MaxRiders]{};
        // Bound collision sweeps on frames where the GPU falls behind.
        const int steps=static_cast<int>(std::ceil(dt*60));
        const Stage before=stage;
        for(int j=0;j<steps&&stage==before;++j)tick(dt/steps,inputs?inputs:idle);
    }
private:
    float originX=0,originY=0,slopeX=0,slopeY=0,nextCloud=80,nextBolt=7;
    int formation=0,attacker=0;
    double clockError=0;
    static constexpr float ShotSpeed=85;
    struct Effect { float next=0; int pulses=0; };
    Effect effects[MaxRiders][10]{};
    static float sq(float v){return v*v;}
    static float limit(float v,float lo,float hi){return v<lo?lo:v>hi?hi:v;}
    static float approach(float from,float to,float rate,float dt){return to+(from-to)*std::exp(-rate*dt);}
    static float east(float u){
        return 95*std::sin(u/168+.15f)+27*std::sin(u/88-1)+4*std::sin(u/46-.5f)
            +6.5f*std::sin(u/31+1.6f)*(1-std::cos(u/216));
    }
    static float altitude(float u){
        return 15*std::sin(u/146)+4*std::sin(u/102)+2*std::sin(u/62);
    }
    static float forwardOffset(float d){
        const float excess=std::fabs(d)-100;
        return excess>0?d/(1+sq(excess/155)):d;
    }
    void followTrack(){
        originX=east(distance);originY=altitude(distance);
        slopeX=(east(distance+1)-east(distance-1))*.5f;
        slopeY=(altitude(distance+1)-altitude(distance-1))*.5f;
        turn=limit(pathX(16)/1.84f,-1,1);
    }
    void enter(Stage next){
        stage=next;age=0;
        for(auto& b:bolts)b.active=false;
        for(auto& a:shots)a.active=false;
        for(auto& p:players){
            auto& gun=p.sentry;
            if((next!=Aster&&next!=Summon&&next!=Dragon)||p.hp<=0||!gun.ammo)gun={};
            else{gun.flight=0;gun.shotTime=-1;}
        }
        if(next!=Aster&&next!=Dragon)return;
        gap=0;target.hit=target.slow=target.penalty=target.hex=0;nextBolt=2;
        if(next==Dragon)target.maxHp=target.hp=3864*3;
        for(int i=0;i<count;i++){
            Rider& p=players[i];
            p.hp=limit(p.hp+35,45,p.maxHp);p.guard=1.2f;
            p.mana=p.maxMana;p.cast=p.hit=p.slow=0;
            for(auto& t:p.cooldown)t=0;
            for(auto& at:p.effectAt)at=0;
            for(auto& effect:effects[i])effect={};
        }
    }
    static void hurt(Rider& p,float amount){
        if(p.guard>0||p.hit>0||p.hp<=0)return;
        const float absorbed=low(p.shield,amount);
        p.shield-=absorbed;
        if(absorbed==amount)return;
        p.hp=limit(p.hp-(amount-absorbed),0,p.maxHp);
        if(!p.hp)p.sentry={};
        p.hit=.68f;p.regen=1.4f;p.slow=.92f;
        p.turbo=p.drift=0;p.speed*=.72f;
    }
    static void decay(float& v,float dt){v=v<=dt+1.e-6f?0:v-dt;}
    void fly(Rider& p,const Input& in,float dt) const {
        const float x=limit(in.x,-1,1),y=limit(in.y,-1,1);
        decay(p.hit,dt);decay(p.slow,dt);decay(p.regen,dt);
        decay(p.guard,dt);decay(p.shieldTime,dt);
        if(!p.shieldTime)p.shield=0;
        decay(p.cast,dt);decay(p.turbo,dt);decay(p.haste,dt);
        if(!p.haste)p.boostRate=1;
        for(auto& t:p.cooldown)decay(t,dt*p.boostRate);
        p.mana=low(p.maxMana,p.mana+11*dt);
        if(p.regen==0)p.hp=limit(p.hp+2.15f*dt,0,p.maxHp);
        if(in.drift){
            if(x*turn>.075f&&p.speed>30)
                p.drift=limit(p.drift+dt*(.29f+.8f*std::fabs(turn)),0,1);
        }else if(p.drift>0){
            if(p.drift>=.25f)p.turbo=.2f+p.drift;
            p.drift=0;
        }
        const float pull=turn*8.4f*sq(p.speed/CruiseSpeed);
        p.vx=approach(p.vx,x*(in.drift?15:12)-pull,in.drift?4.3f:8.f,dt);
        p.vy=approach(p.vy,y*8,7,dt);
        p.bank=approach(p.bank,limit(.32f*turn+x*(in.drift?.94f:.64f),-1,1),6,dt);
        p.x=limit(p.x+p.vx*dt,-9.4f,9.4f);
        p.y=limit(p.y+p.vy*dt,0,8);
        if(std::fabs(p.x)>=9.4f)p.vx=0;
        if(p.y==0||p.y==8)p.vy=0;
        const float wanted=CruiseSpeed+(p.turbo>0?8.f:0.f)+(p.boostRate-1)*10-(p.slow>0?10.f:0.f);
        const float drag=limit(std::fabs(p.x)-8.2f,0,1)*11;
        p.speed=approach(p.speed,limit(wanted-drag,18,62),drag>0?4.f:1.9f,dt);
    }
    template<int N> static Object* spawn(Object (&pool)[N],float x,float y,float d,float r){
        for(auto& item:pool){
            if(item.active)continue;
            item=Object{};item.active=true;
            item.x=x;item.y=y;item.d=d;item.r=r;
            return &item;
        }
        return nullptr;
    }
    void cloudLine(float d){
        const int n=++formation;
        const bool pair=n%4==0;
        const float x=pair?4.7f:6.4f*std::sin(n*2.47f);
        const float y=n%5==1?3.3f:4.7f+2.2f*std::sin(n*1.37f);
        const float r=pair?2.85f:2.4f+.72f*std::cos(n*1.8f);
        spawn(clouds,x,y,d,r);
        if(pair)spawn(clouds,-x,y,d,r);
        nextCloud+=114+20*std::sin(n*1.94f);
    }
    void hazards(float dt,float advance){
        while(nextCloud<distance+165)cloudLine(nextCloud-distance+advance);
        for(auto& c:clouds){
            if(!c.active)continue;
            c.d-=advance;
            if(c.d<-12){c.active=false;continue;}
            if(std::fabs(c.d)>c.r+1)continue;
            for(int i=0;i<count;i++){
                Rider& p=players[i];
                if(sq(c.x-p.x)+sq(c.y-p.y-1.5f)+sq(c.d)<sq(c.r+.62f))hurt(p,7);
            }
        }
        const bool fire=stage==Dragon;
        nextBolt-=dt;
        if(nextBolt<=0){
            int aim=attacker++%count;
            for(int scan=1;scan<count&&players[aim].hp<=0;++scan)aim=(aim+1)%count;
            const int arc=fire?1:0;
            for(int j=-arc;j<=arc;j++){
                auto* b=spawn(bolts,target.x,target.y+1.5f,target.d,fire?1.25f:1.55f);
                if(!b)break;
                b->warning=fire?.85f:1.f;b->player=aim;b->fire=fire;
                b->aimX=players[aim].x+3*j;b->aimY=players[aim].y+1.5f;
            }
            nextBolt=stage==Race?5.2f+.65f*std::cos(attacker*2.f):fire?2.85f:2.32f;
        }
        for(auto& b:bolts){
            if(!b.active)continue;
            if(b.warning>0){
                decay(b.warning,dt);b.x=target.x;b.y=target.y+1.5f;b.d=target.d;
                continue;
            }
            const float travel=dt*(b.fire?46:77);
            if(b.d>travel){
                b.x+=(b.aimX-b.x)*travel/b.d;b.y+=(b.aimY-b.y)*travel/b.d;
                b.d-=travel;continue;
            }
            for(int i=0;i<count;i++){
                Rider& p=players[i];
                if(sq(p.x-b.aimX)+sq(p.y+1.5f-b.aimY)<sq(b.r+.75f))hurt(p,b.fire?17:(stage==Race?9:12));
            }
            b.active=false;
        }
    }
    void aid(const Spell& s){
        for(int j=0;j<count;++j){
            auto& p=players[j];
            if(p.hp<=0)continue;
            if(s.kind==haste){p.haste=s.duration;p.boostRate=s.power;}
            else p.hp=low(p.hp+s.power,p.maxHp);
        }
    }
    void damage(const Rider& p,int slot){
        const float power=p.spell(slot).power*(slot?1:primaryAttackAtLevel(p.level));
        target.hp=high(0,target.hp-power*(target.hex>0?target.amp:1));
        target.hit=.125f;
    }
    void impact(int i,int slot){
        auto& p=players[i];
        ++p.impactIndex;p.effectAt[slot]=time;
        const auto& s=p.spell(slot);
        target.hit=.125f;
        if(s.kind==drain&&p.hp>0)p.hp=low(p.hp+s.power*.16f,p.maxHp);
        if(stage==Race){
            const bool control=s.kind==freeze||s.kind==vortex;
            target.slow=high(target.slow,control?3.f:slot?2.5f:1.5f);
            target.penalty=high(target.penalty,control?7.f:slot?5.f:3.f);
            return;
        }
        if(s.kind==curse){target.hex=s.duration;target.amp=s.power;return;}
        if(s.kind==meteor){effects[i][slot]={s.duration,1};return;}
        if(s.kind==storm||s.kind==vortex)effects[i][slot]={.5f,int(std::ceil(s.duration*2))-1};
        damage(p,slot);
    }
    bool visibleToSentry(const Rider& p) const {
        if(!p.hp||!target.hp||target.d<=0)return false;
        const float dx=pathX(target.d)+target.x-p.x,dy=pathY(target.d)+target.y-p.y;
        for(const auto& c:clouds){
            if(!c.active||c.d<=0||c.d>=target.d)continue;
            const float f=c.d/target.d;
            if(sq(pathX(c.d)+c.x-p.x-dx*f)+sq(pathY(c.d)+c.y-p.y-1.5f-dy*f)<sq(c.r))return false;
        }
        return true;
    }
    void tickSentry(int i,float dt){
        auto& p=players[i];
        auto& gun=p.sentry;
        if(!gun.active)return;
        if(!p.hp){gun={};return;}
        gun.elapsed+=dt;
        if(gun.flight>0){
            gun.flight=gun.shotTime+SentryFlight-gun.elapsed;
            if(gun.flight<=1.e-5){
                gun.flight=0;
                if(target.hp>0)impact(i,gun.slot);
                if(!gun.ammo){gun.active=false;return;}
            }
        }
        if(gun.elapsed+1.e-5<gun.next)return;
        // Reserve ammunition while obscured. Resume from the current time
        // so missed opportunities cannot become a rapid catch-up volley.
        if(!visibleToSentry(p)){gun.next=0;return;}
        gun.shotTime=gun.next>0?gun.next:gun.elapsed;
        gun.next=gun.shotTime+SentryInterval;
        gun.flight=gun.shotTime+SentryFlight-gun.elapsed;
        --gun.ammo;
    }
    void cast(int i,int slot){
        auto& p=players[i];
        if(!p.knows(slot)||p.cooldown[slot]>0||p.mana<spellManaCost(slot))return;
        const auto& s=p.spell(slot);
        switch(s.kind){
            case sentry:
                if(p.sentry.active)return;
                p.sentry={true,SentryCapacity,slot,0,SentryDelay};
                break;
            case ward:p.shield=s.power;p.shieldTime=s.duration;break;
            case haste:case heal:p.effectAt[slot]=time;aid(s);break;
            case sanctuary:p.effectAt[slot]=time;aid(s);effects[i][slot]={.5f,int(std::ceil(s.duration*2))-1};break;
            default:{
                auto* a=spawn(shots,p.x,p.y+1.5f,0,.25f);
                if(!a)return;
                a->player=i;a->slot=slot;a->tracking=p.locked;
                break;
            }
        }
        p.cooldown[slot]=s.cooldown;p.cast=.15f;p.lastSlot=slot;
        p.mana-=spellManaCost(slot);
        if(slot==1)p.guard=1.5f;
    }
    void combat(float dt,const Input* inputs){
        const bool drake=stage==Dragon,chase=stage==Race;
        for(int i=0;i<count;i++){
            Rider& p=players[i];
            for(int k=0;k<10;++k){
                auto& e=effects[i][k];
                if(e.pulses<=0)continue;
                decay(e.next,dt);
                if(e.next>0)continue;
                if(p.spell(k).kind==sanctuary)aid(p.spell(k));
                else damage(p,k);
                e.next=.5f;
                --e.pulses;
            }
            p.locked=p.hp>0&&std::fabs(target.x-p.x)<=(chase?5:drake?8:6)
                &&std::fabs(target.y-p.y)<=(chase?4:drake?6.5f:5.f);
            if(p.hp<=0)continue;
            const auto& in=inputs[i];
            if(in.slot>=0)cast(i,in.slot);
            if(in.cast)cast(i,0);
            if(in.guard)cast(i,1);
            if(in.special)cast(i,p.equipped);
        }
        for(int i=0;i<count;++i)tickSentry(i,dt);
        for(auto& a:shots){
            if(!a.active)continue;
            const float left=target.d-a.d;
            if(left<=dt*ShotSpeed){
                if(a.tracking)impact(a.player,a.slot);
                a.active=false;
            }else{
                if(a.tracking){
                    a.x+=(target.x-a.x)*dt*ShotSpeed/left;
                    a.y+=(target.y+1.5f-a.y)*dt*ShotSpeed/left;
                }
                a.d+=dt*ShotSpeed;
            }
        }
    }
    void tick(float dt,const Input* inputs){
        // Preserve sub-frame clock precision through the chase and both fights.
        const double elapsed=static_cast<double>(time)+clockError;
        if(stage==Race){
            dt=low(dt,float(ChaseSeconds-elapsed));
            if(dt<=0){time=ChaseSeconds;timedOut=true;enter(Lost);return;}
        }
        const double t=elapsed+dt;
        time=static_cast<float>(t);clockError=t-time;age+=dt;
        float speed=0;
        int alive=0;
        for(int i=0;i<count;i++){
            Rider& p=players[i];
            if(p.hp<=0)continue;
            fly(p,inputs[i],dt);
            speed+=p.speed;++alive;
        }
        if(!alive){enter(Lost);return;}
        const float advance=dt*speed/alive;
        distance+=advance;followTrack();
        const bool chase=stage==Race;
        target.x=std::sin(time*.78f)*(chase?3.2f:5.4f)+std::sin(time*1.53f)*1.45f;
        target.y=3.25f+std::sin(time*.97f)*1.7f+(stage==Dragon?1:0);
        decay(target.hit,dt);decay(target.slow,dt);decay(target.hex,dt);
        if(!target.slow)target.penalty=0;
        target.d=chase?22+limit(gap*.08f,0,43):22+std::sin(age*1.4f)*3;
        combat(dt,inputs);
        if(!chase&&target.hp<=0){enter(stage==Dragon?Crash:Summon);return;}
        hazards(dt,advance);
        bool survivor=false;
        for(int i=0;i<count;i++)survivor|=players[i].hp>0;
        if(!survivor){enter(Lost);return;}
        if(chase){
            gap+=(ChaseSpeed-target.penalty)*dt-advance;
            if(gap<=0)enter(Aster);
            else if(time>=ChaseSeconds){time=ChaseSeconds;timedOut=true;enter(Lost);}
        }
    }
};
} // namespace Night
