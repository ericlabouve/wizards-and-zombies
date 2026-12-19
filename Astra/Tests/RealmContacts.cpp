// c++ -std=c++17 -O2 Astra/Tests/RealmContacts.cpp -o .web-build/realm-contacts && .web-build/realm-contacts
#include <initializer_list>
#include <cassert>
#include <cmath>
#include <cstdio>
#include "../../Source/Nightward/Simulation.h"

#include "../Source/Astral/RealmContours.inl"
#include "../Source/Astral/ArmorContact.inl"
#include "../Source/Astral/CentaurStride.inl"
using namespace Night;
static Simulation g;

static void footprints(){
    // Compare the drawing predicates with the original inline damage tests.
    // Include partial and fully opened arenas, so walls cut across the fields.
    for(int map=0;map<3;map++)for(int round:{1,4,5})for(int open:{0,1}){
        g.start(0,map,113);
        if(open){g.opened=63;g.rebuildMap();}
        g.placeDragon(round,0);
        auto& d=g.dragon;
        for(int dir=0;dir<6;++dir){
            d.p=dir%2?V{0,0}:g.party[0].p;d.dir=g.bearings[dir*2];
            g.startInhale();
            auto& k=g.trees[0];
            k.p=d.p;k.dir=d.dir;k.aim=k.p+k.dir*5;
            for(int x=-33;x<=33;++x)for(int z=-33;z<=33;++z){
                const V p=d.p+V{x*.32f,z*.32f},gap=p-d.p;
                const float pace=round==5?1.5f:1.f;
                const V mouth=d.p+d.aim*(2.2f*d.scale),flame=p-mouth;
                const float along=flame.dot(d.aim);
                const float side=std::abs(flame.x*d.aim.z-flame.z*d.aim.x);
                assert(g.inFire(p)==(along>=-.35f&&along<=d.breathLength+.35f&&d.breathLength>=.05f&&
                    side<=.93f*d.scale+.23f*along&&g.clear(d.p,p,.015f)&&g.clear(mouth,p,.015f)));
                assert(g.inDragonBite(p)==(gap.length()<2.05f*pace&&g.clear(d.p,p)));
                assert(g.inDragonClaw(p)==(gap.length()<=4.9f*pace&&gap.dot(d.aim)>-.5f&&g.clear(d.p,p,.03f)));
                assert(g.inDragonTail(p)==(gap.length()<=8.5f&&g.clear(d.p,p,.04f)));
                k.rake=false;
                for(bool boss:{false,true})
                    assert(g.inKeeperBlow(k,boss,p)==(gap.length()<(boss?5.4f:3.f)&&gap.dot(k.dir)>-.4f&&g.clear(k.p,p)));
                k.rake=true;
                assert(g.inKeeperBlow(k,true,p)==((p-k.aim).length()<2.75f&&g.clear(k.p,p)));
            }
        }
    }
}

static void sampledContours(){
    FMarkedArea marks;
    FFireLane lane;
    const auto verify=[&](auto inside){
        assert((marks.Outer[0]-marks.Outer[marks.Steps]).length()==0);
        for(auto point:marks.Outer)assert(inside(point));
    };
    for(int map=0;map<3;++map)for(int i=0;i<12;++i)for(int open:{0,1}){
        g.start(0,map,113);
        if(open){g.opened=63;g.rebuildMap();}
        g.placeDragon(i%2?1:5,0);
        auto& d=g.dragon;
        d.p=g.party[0].p;d.dir=g.bearings[i];g.startInhale();
        if(d.breathLength>.05f&&g.inFire(g.fireMouth())){
            lane.Update(g);
            for(int j=0;j<=lane.Steps;j++){
                for(auto point:{lane.Sides[0][j],lane.Sides[1][j],lane.Middle[j]})assert(g.inFire(point));
                assert((lane.At(float(j)/lane.Steps,0)-lane.Middle[j]).length()<.0001f);
            }
        }
        marks.Update(g,FMarkedArea::Claw);
        verify([](V p){return g.inDragonClaw(p);});
        marks.Update(g,FMarkedArea::Bite);
        verify([](V p){return g.inDragonBite(p);});
        marks.Update(g,FMarkedArea::Tail);
        verify([](V p){return g.inDragonTail(p);});
        auto& k=g.trees[3];k.p=d.p;k.dir=d.dir;k.rake=false;
        marks.Update(g,FMarkedArea::Bough,3);
        verify([&](V p){return g.inKeeperBlow(k,true,p);});
        k.rake=true;k.aim=k.p+k.dir*1.5f;
        if(g.clear(k.p,k.aim)){
            marks.Update(g,FMarkedArea::Rake,3);
            verify([&](V p){return g.inKeeperBlow(k,true,p);});
        }
    }
}

static void strikeTiming(){
    for(int hz:{30,60,120})for(int state:{13,14})for(int side:{1,-1}){
        g.start(0,0,113);
        g.placeDragon(5,0);
        auto& d=g.dragon;
        d.p={0,0};d.aim=d.dir={0,1};
        g.party[0].p={0,2.f*side};g.party[0].hp=500;
        g.invulnerable=0;g.dragonPhase(state,state==13?.88f:1.32f);
        int hits=0;
        while(d.state==state){
            const float before=g.party[0].hp;
            g.advanceDragon(1.f/hz);
            if(before==g.party[0].hp)continue;
            ++hits;
            const float threshold=state==13?.55f:.58f;
            assert(d.phase>=threshold&&d.phase-threshold<1.f/(hz*d.duration)+.0001f);
        }
        assert(hits==int(state==14||side==1));
    }
    for(int hz:{30,60,120})for(int i:{0,3}){
        g.start(0,2,113);
        const bool boss=i==3;
        auto& k=g.trees[i];k={};
        k.hp=k.maxHp=1500;k.windup=1;k.hostile=true;k.dir={0,1};
        g.party[0].p={0,1};g.party[0].hp=500;g.invulnerable=0;
        while(k.windup>0){
            g.tickKeeper(k,1.f/hz,boss);
            assert(k.strikes==int(k.windup<=.28f));
        }
        assert(g.party[0].hp==500-(boss?63:24));
    }
}

static void openingTruce(){
    g.start(0,2,113);g.player(0).powerScale=1;
    auto& k=g.trees[0];
    g.damageTree(Simulation::FirstKeeper,40,true);
    assert(k.warned&&!k.hostile&&k.shield==4.4f);
    const float hp=k.hp;
    g.damageTree(Simulation::FirstKeeper,500,true);
    assert(hp==k.hp&&!k.hostile);
    g.tickKeeper(k,4.4f,false);
    g.damageTree(Simulation::FirstKeeper,170,true);
    assert(k.hostile&&k.shield==0);
}

static void footfalls(){
    for(int hz:{30,60,120}){
        FCentaurStride m;
        assert(m.Update({0,0},0,0,false));
        int taps[4]={};
        for(int j=1;j<=hz*6;j++){
            const float t=float(j)/hz;
            const V at={t*9,0};
            assert(!m.Update(at,t,0,false));
            for(int i=0;i<4;i++){
                const auto leg=m.Sample(i);
                assert(leg.Phase>=0&&leg.Phase<1&&leg.Lift>=0&&leg.Lift<.42f);
                if(leg.Landed){++taps[i];assert(leg.Lift==0);}
            }
            const float stride=m.Stride;
            assert(!m.Update(at,t,0,false));
            assert(m.Stride==stride);
            for(int i=0;i<4;i++)assert(!m.Sample(i).Landed);
        }
        for(auto count:taps)assert(count>=12&&count<=14);
        const float end=m.Stride;
        for(int i=1;i<=hz;i++)m.Update({54,0},6+float(i)/hz,0,false);
        assert(m.Stride==end&&m.Speed<.001f);
        assert(m.Update({54,0},7,-1,false)&&m.Stride==0);
        assert(m.Update({0,0},7,1,false)&&m.Speed==0);
    }
}

static void trample(){
    for(int hz:{30,60,120}){
        g.start(0,0,113);g.configureParty(1,false,1,false);
        g.opened=63;g.rebuildMap();
        g.centaur.riding=true;g.mountOwner=0;
        g.centaur.dir={0,-1};g.party[0].p={0,12};
        g.living=0;g.invulnerable=600;g.pending=1;g.spawn=600;
        for(auto& e:g.dead)e={};
        for(int i=0;i<8;i++){
            auto& e=*g.addDead({i%2?.61f:-.61f,7.5f-1.88f*i},i%3==1?2:0);
            e.hp=e.maxHp=100;e.stun=6;
        }
        int hits[8]={};
        for(int frame=0;frame<2*hz;frame++){
            g.step(1.f/hz,{0,-1},{0,-1},0,-1,false,false,false,true);
            for(int j=0;j<8;j++){
                const auto& m=g.dead[j].mind;
                if(m.stampedeAfter<=g.age||m.shoveLeft<=0)continue;
                if(hits[j]==0){
                    assert(m.shove.x*(j%2?1:-1)>0&&m.shove.z<0);
                    const float prop=m.stampedeAfter-g.age-.85f+Simulation::ShoveTime-m.shoveLeft;
                    assert(std::abs(prop)<.12f);
                }
                ++hits[j];
            }
        }
        for(int i=0;i<8;i++){
            assert(hits[i]>0);
            assert(std::abs(g.dead[i].hp-52)<.001f);
        }
    }
}

static void armorContacts(){
    // One emitter per caster. A second caster on the same victim cannot
    // erase the first mark. Damage during a tick storm adds to the same
    // emitter, but never defers the start of the next animation.
    for(int hz:{30,60,120}){
        FArmorContact marks[4];
        for(int i=0;i<hz*3;i++){
            const float now=float(i)/hz;
            for(int caster=0;caster<4;caster++){
                auto& mark=marks[caster];
                const auto before=mark;
                const float damage=1+caster;
                if(mark.Record(now,damage,caster)){
                    assert(mark.Amount==damage&&mark.Start==now);
                    assert(before.Amount==0||now-before.Start>=FArmorContact::Group);
                }else assert(mark.Amount==before.Amount+damage&&mark.Start==before.Start);
                assert(mark.Live(now)&&mark.School==caster);
                assert(!mark.Live(now+.4f));
                assert(!mark.Record(now,0,caster)&&!mark.Record(now,-1,caster));
            }
        }
        assert(marks[0].Record(3,4,2)); // Soul transfer
        assert(marks[0].School==2&&marks[0].Amount==4);
        assert(marks[0].Record(.05f,7,2)); // Run clock reset
        assert(!marks[0].Live(0)&&marks[0].Amount==7);
    }
    // A ray looking out from the aim point meets the front surface first.
    // Unit sphere with centers in front of, at, and behind the anchor.
    assert(FArmorContact::ShellDistance(2,1)==3);
    assert(FArmorContact::ShellDistance(0,1)==1);
    assert(FArmorContact::ShellDistance(-.5f,1)==.5f);
    assert(FArmorContact::ShellDistance(-2,1)==0);
    assert(FArmorContact::ShellDistance(3,-1)==0);
}

int main(){
    armorContacts();
    footprints();sampledContours();strikeTiming();openingTruce();
    footfalls();trample();
    std::puts("Verified per-caster armor contacts, dragon/tree footprints and strike timing, keeper truce, gallop contact, and eight stampede hits at 30/60/120 Hz.");
}
