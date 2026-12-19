// clang++ -std=c++17 -O2 Astra/Tests/Twins.cpp -o .web-build/twins && .web-build/twins
#include <cassert>
#include <cmath>
#include <cstdio>
#include <initializer_list>
#include "../../Source/Nightward/Simulation.h"
#include "../Relay/wire.inl"
using namespace Night;
static Simulation g;

static void stage(int seats){
    constexpr int heroes[]={0,1,2,3};
    g.start(0,4,113,true);
    if(seats>1)g.configureOnline(seats,heroes);
    else g.configureParty(1,false,1,false);
    g.opened=63;g.crossing.depth=1;g.rebuildMap();g.placeDragon(3,5);
    g.dragonPhase(3,1.f);g.spawn=999;
    for(int i=0;i<seats;++i)g.party[i].p={20,20};
    g.damageDragon(1e7f,true);
    g.advanceDragon(5);
    assert(g.descending()&&g.crossing.left==14);
    g.crossing.left=0;g.arriveBelow();
    assert(!g.courtScene()&&g.dragon.state==11&&g.dragon.duration>=5);
    for(int i=0;i<seats;++i){
        assert((g.party[i].p-V{0,12}).length()<4);
        assert(g.player(i).invulnerable>=5);
    }
    g.advanceDragon(5);
    assert(g.twinsApart()&&g.dragon.state==12&&g.courtScene());
    assert((g.dragon.p-g.court.twin).length()>=6);
    assert(g.court.moonHp*2==g.dragon.maxHp);
    g.advanceDragon(3);
    assert(g.dragon.state==2&&g.dragon.duration>=5.5f);
    g.advanceDragon(5.5f);
    assert(g.dragonTarget()&&g.dragon.duration>=5&&!g.courtScene());
}

// All seats focus independently over the normal online input codec.
// Hold focus while turning through the *other* body, then release and
// reacquire. A duplicate world must produce the same tick digest.
static void lockedShots(){
    stage(4);
    static Simulation mirror;
    g.training=true;
    g.dragon.p={-2,5};
    g.court.twin={1.6f,5}; // Both wings stay within the 36-degree retention cone.
    for(int i=0;i<4;++i)g.party[i].p={0,11};
    const float hp=g.court.moonHp;
    mirror=g;
    for(unsigned frame=1;frame<=24;frame++){
        unsigned char bytes[44]={};
        bytes[0]=frame;
        for(int i=0;i<4;++i){
            const bool moon=bool(i&1)!=(frame>1);
            const V face=((moon?g.court.twin:g.dragon.p)-g.party[i].p).unit();
            FAstraWire::Write(bytes+4+i*10,frame,{{},face,.2f,frame==2?0:-1,frame==20?0:260},i>1);
        }
        for(auto* world:{&g,&mirror})assert(FAstraWire::Apply(*world,bytes,sizeof(bytes),frame));
        assert(FAstraWire::Check(mirror)==FAstraWire::Check(g));
        const int expected=frame<20?10:frame==20?0:5;
        assert(g.court.trackMask==expected);
    }
    assert(g.court.moonHp<hp&&g.dragon.hp-g.court.moonHp<hp);
}

int main(){
    lockedShots();
    for(int seats=1;seats<=4;seats++){
        stage(seats);
        auto& d=g.dragon;
        auto& c=g.court;
        const V sun=d.p,moon=c.twin;
        const float hp=c.moonHp;
        unsigned moves=0;
        for(int tick=0;tick<30*27;++tick){
            g.advanceDragon(1.f/30);
            if(tick==49){
                assert(d.state==3&&(d.p-sun).length()>.5f&&(c.twin-moon).length()>.5f);
            }
            if(d.state==4){
                assert(tick>=149&&d.duration>=2.f);
                moves|=1u<<c.move;
                if(c.move==Simulation::Shears){
                    assert(g.twinsApart());
                    for(int k=0;k<2;++k){
                        const V source=k?c.twin:d.p;
                        assert(g.shearLine(k,.5f).dot((c.mark[0]-source).unit())>.999f);
                    }
                }
            }
            if(d.state==5)assert(tick>=210);
        }
        printf("P%d moves %u\n",seats,moves);
        assert(moves&(1u<<Simulation::Shears));
        assert(moves&(1u<<Simulation::Starfall));
        assert(moves&(1u<<Simulation::Meridian));
        const int xp=g.player(0).xp;
        g.damageDragon(100,true,0,-1,true);
        assert(c.moonHp==hp-100&&d.hp-c.moonHp==hp);
        const V survivor=c.twin;
        g.damageDragon(1e7f,true);
        assert(d.hp==hp-100&&g.dragonTarget()&&!g.twinsApart()&&c.moonOnly);
        assert((survivor-d.p).length()==0&&xp==g.player(0).xp&&c.move==Simulation::Still);
        g.damageDragon(1e7f,true);
        assert(!g.dragonTarget()&&d.state==7&&g.player(0).xp>xp);
        stage(seats);
        g.damageDragon(1e7f,true,0,-1,true);
        assert(!g.twinsApart()&&!c.moonOnly&&c.moonHp==0&&d.hp==hp);
        g.advanceDragon(3);
        assert(c.move!=Simulation::Shears);
        g.damageDragon(1e7f,true);
        g.advanceDragon(5);
        assert(!g.courtScene()&&d.state==11&&d.duration>=5);
    }
    puts("Independent wings, three attack patterns, both defeat orders, XP, cinematic and landing grace passed.");
}
