#include "../Source/Nightward/Stormflight.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>

using Flight=Night::Stormflight;
static float steer(float delta,float margin){
    return std::fabs(delta)>margin?(delta>0?1.f:-1.f):0.f;
}
static Flight::Input pilot(const Flight& r,int i,bool drift){
    const auto& p=r.players[i];
    float x=r.count==2?(i?2.f:-2.f):0.f,y=3;
    if(r.stage!=Flight::Race){x=r.target.x*.55f;y=r.target.y;}
    for(const auto& c:r.clouds){
        if(c.active&&c.d>0&&c.d<p.speed*1.5f&&std::fabs(c.x-x)<4&&std::fabs(y+1.5f-c.y)<4){
            y=c.y<5.5f?7.8f:0.f;break;
        }
    }
    for(const auto& b:r.bolts){
        if(b.active&&b.player==i&&b.warning>.35f){x=b.aimX<0?4.f:-4.f;break;}
    }
    const float axis=steer(x-p.x,1.1f);
    return {axis,steer(y-p.y,.9f),drift&&axis*r.turn>.1f,true,true};
}

static void run(int count,bool drift){
    Flight r;
    r.start(count,true);
    r.step(4.4f,nullptr);assert(r.stage==Flight::Portal);
    r.step(.1f,nullptr);assert(r.stage==Flight::Summit);
    r.step(10,nullptr);assert(r.stage==Flight::Race&&r.time==0);
    int visited=0;
    bool surge=false,hit=false,cloudInDuel=false;
    float caught=0;
    for(int j=0;j<2500&&r.stage!=Flight::Victory&&r.stage!=Flight::Defeat;j++){
        visited|=1<<r.stage;
        Flight::Input inputs[Flight::MaxRiders]{};
        for(int i=0;i<count;i++){
            const auto& p=r.players[i];
            assert(p.hp>=0&&p.hp<=100);
            assert(std::fabs(p.x)<10&&p.y>=0&&p.y<=8);
            if(p.hit>0)hit=true;
            if(p.turbo>0)surge=true;
            inputs[i]=pilot(r,i,drift);
        }
        assert(r.pathX(0)==0&&r.pathY(0)==0);
        if(r.stage==Flight::Aster){
            assert(r.target.maxHp==1380*2);
            if(!caught)caught=r.time;
            for(const auto& c:r.clouds)if(c.active&&std::fabs(c.d)<5)cloudInDuel=true;
        }
        if(r.stage==Flight::Dragon)assert(r.target.maxHp==11592);
        r.step(.2f,inputs);
    }
    assert(surge==drift&&hit);
    assert(r.stage==Flight::Victory);
    for(auto phase:{Flight::Race,Flight::Aster,Flight::Summon,Flight::Dragon,Flight::Crash})assert(visited&(1<<phase));
    assert(caught>0&&caught<Flight::ChaseSeconds&&cloudInDuel);
    const float t=r.time;
    r.step(1,nullptr);
    assert(t==r.time);
    std::printf("%dP victory caught %.1fs, finished %.1fs\n",count,caught,t);
}

static void checkDeadline(){
    for(float gap:{.001f,.05f}){
        Flight r;
        r.start(1,false);r.step(0,nullptr,true);
        Flight::Input in{};
        r.gap=gap;r.time=149.999f;r.players[0].speed=46;
        r.step(.05f,&in);
        assert(r.time==150);
        assert(gap<.01f?r.stage==Flight::Aster:r.stage==Flight::Lost&&r.timedOut);
    }
}

static void checkSlow(){
    for(bool lock:{false,true}){
        Flight r;
        r.start(1,false);r.step(0,nullptr,true);
        if(!lock)r.players[0].x=-9;
        Flight control=r;
        Flight::Input in{};in.cast=true;
        r.step(.02f,&in);control.step(.02f,nullptr);
        assert(r.shots[0].active&&r.shots[0].tracking==lock);
        assert(r.target.slow==0&&r.gap==control.gap);
        r.step(.9f,nullptr);control.step(.9f,nullptr);
        assert(!r.shots[0].active&&r.target.hp==r.target.maxHp);
        assert(r.target.penalty==(lock?3:0));
        assert(lock?r.gap<control.gap:r.gap==control.gap);
        r.step(1.6f,nullptr);control.step(1.6f,nullptr);
        assert(r.target.slow==0&&r.target.penalty==0);
        const float gain=control.gap-r.gap;
        r.step(.5f,nullptr);control.step(.5f,nullptr);
        assert(std::fabs(control.gap-r.gap-gain)<.001f);
    }
}

static void checkProfiles(){
    Night::Simulation game{};
    for(int id=0;id<4;++id){
        game.startAdventure(id,42);
        game.restoreProgress(Night::totalXPForLevel(8),896);
        for(int k=0;k<10;++k){
            Flight r;
            r.start(1,false,&game);r.step(0,nullptr,true);
            auto& p=r.players[0];
            const auto& spell=game.spell(k);
            assert(p.level==8&&p.maxHp==game.party[0].maxHp&&p.maxMana==game.maxMana);
            assert(&p.spell(k)==&spell&&p.knows(k));
            p.hp=40;p.regen=2;
            Flight::Input input{};input.slot=k;
            r.step(1.f/60,&input);
            assert(p.cooldown[k]==spell.cooldown&&p.mana==p.maxMana-Night::spellManaCost(k));
            if(spell.kind==Night::ward)assert(p.shield==spell.power);
            else if(spell.kind==Night::haste)assert(p.haste==spell.duration);
            else if(spell.kind==Night::heal||spell.kind==Night::sanctuary)assert(p.hp>40);
            else if(spell.kind==Night::sentry){
                assert(!r.shots[0].active&&p.sentry.ammo==100);
                for(auto& c:r.clouds)c.active=false;
                r.step(.96f,nullptr);
                assert(r.target.penalty==5&&r.target.hp==2760&&p.turbo==0);
                continue;
            }
            else{
                assert(r.shots[0].active&&r.shots[0].slot==k);
                r.step(.9f,nullptr);
                const bool bind=spell.kind==Night::freeze||spell.kind==Night::vortex;
                assert(r.target.penalty==(bind?7:k?5:3)&&r.target.hp==2760);
                if(spell.kind==Night::drain)assert(p.hp>40);
                r.gap=.001f;p.speed=46;
                r.step(.016f,nullptr);assert(r.stage==Flight::Aster&&r.target.slow==0);
                assert(p.cooldown[k]==0&&p.mana==p.maxMana);
                p.x=r.target.x;p.y=r.target.y;
                r.step(.01f,&input);r.step(1.7f,nullptr);
                if(spell.kind==Night::curse)assert(r.target.hex>0&&r.target.amp==spell.power);
                else if(!k)assert(r.target.hp==2760-spell.power*Night::primaryAttackAtLevel(8));
                else assert(r.target.hp<2760);
                continue;
            }
            assert(!r.shots[0].active&&r.target.slow==0);
        }
    }
    game.startAdventure(0,42);game.configureParty(2,false,3,true);
    game.restoreProgress(0,1<<9);game.restoreSecondProgress(0,1<<7);
    Flight r;
    r.start(2,false,&game);r.step(0,nullptr,true);
    auto& one=r.players[0];auto& two=r.players[1];
    one.cycle(1);two.cycle(-1);
    assert(one.equipped==9&&two.equipped==7);
    Flight::Input in[2]{};
    in[0].special=true;in[1].slot=9;
    r.step(.02f,in);
    assert(one.cooldown[9]>0&&two.cooldown[9]==0&&two.mana==two.maxMana);
    in[1].slot=7;r.step(.02f,in);
    assert(r.shots[0].player==0&&r.shots[0].slot==9);
    assert(r.shots[1].player==1&&r.shots[1].slot==7&&!r.shots[2].active);
    r.step(.9f,nullptr);
    assert(r.target.penalty==5);
}

static void checkSentry(){
    Flight::Input input[2]{};
    input[0].slot=input[1].slot=8;
    for(bool locked:{true,false}){
        Flight r;
        r.start(1,false);
        r.stage=Flight::Dragon;
        r.target.hp=r.target.maxHp=11592;
        auto& p=r.players[0];
        auto& gun=p.sentry;
        p.wizard=2;p.learned=1023;p.hp=p.maxHp=2000;
        if(!locked)p.x=-9;
        r.step(.013f,input);
        assert(p.locked==locked&&!r.shots[0].active&&gun.ammo==100);
        for(int n=1;n<=100;n++){
            for(auto& c:r.clouds)c.active=false;
            r.step(n==1?.786f:.049f,nullptr);
            assert(gun.ammo==101-n);
            r.step(.001f,n==79?input:nullptr);
            if(n==79)assert(p.mana==p.maxMana&&p.cooldown[8]==0);
            assert(gun.ammo==100-n&&gun.active&&gun.flight>0);
            assert(std::fabs(gun.shotTime-(.8+.2*(n-1)))<1.e-5);
            r.step(.149f,nullptr);
            assert(r.target.hp==r.target.maxHp-30*(n-1));
            r.step(.001f,nullptr);
            assert(r.target.hp==r.target.maxHp-30*n);
            assert(gun.active==(n<100));
        }
        r.step(.6f,nullptr);
        assert(r.target.hp==r.target.maxHp-3000);
        r.step(.01f,input);
        assert(gun.active&&gun.ammo==100);
    }

    Flight r;
    r.start(2,false);r.step(0,nullptr,true);
    auto& p=r.players[0];auto& q=r.players[1];
    p.wizard=q.wizard=2;p.learned=q.learned=1023;
    r.step(.799f,input);
    auto& c=r.clouds[5];
    c.active=true;c.x=0;c.y=3.5f;c.d=40;c.r=18;
    r.step(.24f,nullptr);
    assert(p.sentry.ammo==100&&q.sentry.ammo==100);
    for(auto& cloud:r.clouds)cloud.active=false;
    r.step(.01f,nullptr);
    assert(p.sentry.ammo==99&&q.sentry.ammo==99);
    r.gap=.001f;p.speed=q.speed=46;q.hp=0;
    r.step(.01f,nullptr);
    assert(r.stage==Flight::Aster&&p.sentry.ammo==99&&p.sentry.flight==0);
    assert(!q.sentry.active&&q.hp>0);
    r.step(.18f,nullptr);
    assert(r.target.hp==2760);
    r.target.hp=30;
    r.step(.18f,nullptr);
    assert(r.stage==Flight::Summon&&p.sentry.ammo==98);
    r.step(0,nullptr,true);
    assert(r.stage==Flight::Dragon&&p.sentry.ammo==98&&r.target.hp==r.target.maxHp);
    p.hp=q.hp=0;r.step(.01f,nullptr);
    assert(!p.sentry.active);
}

int main(){
    static_assert(Flight::ChaseSeconds==150);
    checkDeadline();checkSlow();checkProfiles();checkSentry();
    run(1,false);run(2,true);run(3,true);run(4,true);
    Flight survivor;
    survivor.start(4,false);survivor.step(0,nullptr,true);
    for(int i=0;i<3;i++)survivor.players[i].hp=0;
    survivor.step(3.f,nullptr);
    assert(survivor.stage==Flight::Race&&survivor.players[3].hp>0);
    for(const auto& b:survivor.bolts)if(b.active)assert(b.player==3);
    survivor.players[3].hp=0;
    survivor.step(.02f,nullptr);assert(survivor.stage==Flight::Lost);
    for(int count:{1,2,3,4}){
        Flight ride;
        ride.start(count,false);ride.step(0,nullptr,true);
        ride.step(1,nullptr);
        assert(ride.gap<Flight::StartingGap);
        Flight::Input rail[Flight::MaxRiders]{};
        for(int i=0;i<count;i++){
            assert(ride.players[i].speed>43);
            rail[i].x=-1;rail[i].y=1;rail[i].guard=true;
        }
        for(int i=0;i<800&&ride.stage!=Flight::Defeat;i++)ride.step(.2f,rail);
        assert(ride.stage==Flight::Defeat&&ride.timedOut&&ride.time==150);
    }
    Flight r;
    r.start(2,false);
    r.step(0,nullptr,true);
    assert(r.stage==Flight::Race);
    auto& c=r.clouds[5];c.active=true;c.x=0;c.y=3.5f;c.r=3;c.d=4;
    Flight::Input inputs[2]{};
    inputs[0].guard=true;
    r.step(.25f,inputs);
    assert(r.players[0].hp==100&&r.players[1].hp<100);
    r.players[1].hp=0;r.gap=.001f;r.players[0].speed=46;r.time=149.9f;
    r.step(.05f,inputs);
    assert(r.stage==Flight::Aster&&r.players[1].hp>0);
    r.players[0].x=-std::copysign(9.f,r.target.x);
    inputs[0].cast=true;
    r.step(.5f,inputs);
    assert(r.time>150&&r.target.hp==r.target.maxHp);
    r.players[0].x=r.target.x;r.players[0].y=r.target.y;
    r.step(.8f,inputs);
    assert(r.target.hp<r.target.maxHp);
    r.players[0].hp=r.players[1].hp=0;
    r.step(.1f,inputs);assert(r.stage==Flight::Lost&&!r.timedOut);
    r.step(0,nullptr,true);assert(r.stage==Flight::Defeat);
    r.start(1,false);assert(r.stage==Flight::Summit&&r.time==0&&r.target.hp==2760);
    std::puts("Native Stormflight, 40 mounted spells, slowdown, deadlines, wards, phase revives, tracking, late catch, defeat, skip and reset passed.");
}
