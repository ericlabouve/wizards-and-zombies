#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cmath>
#include <cstdio>
using namespace Night;

int main(){
    int teamHits[4]={},attentive[4]={},highestBearingCount=0,unaware=0;
    for(unsigned seed=1;seed<=12;seed++){
        Simulation g{};g.start(0,2,seed);g.opened=31;g.rebuildMap();
        g.wave=12;g.pending=0;g.living=0;
        for(auto& e:g.dead)e={};
        for(int i=0;i<44;i++){
            V p={float(i%9-4)*1.24f,3.8f-float(i/9)*1.14f};
            if(g.clear(p,p,.45f))g.addDead(p,i%3);
        }
        float minSpeed=100,maxSpeed=0;
        for(const auto& e:g.dead)if(e.hp>0&&e.type==0){minSpeed=low(minSpeed,e.speed);maxSpeed=high(maxSpeed,e.speed);}
        assert(maxSpeed-minSpeed>.2f);
        for(int i=0;i<4;i++){
            auto& a=g.party[i];a.shield=100000;a.shieldTime=600;a.attack=1000;
        }
        for(int tick=0;tick<400;tick++){
            g.invulnerable=0;g.step(.02f,{0,0},{0,-1},0,-1,false,false,false,false);
            for(int i=0;i<g.eventCount;i++)if(g.events[i].type==Hit)teamHits[g.events[i].who]++;
            if(tick==10||tick==60||tick==175){
                unsigned headings=0;
                for(auto& e:g.dead)if(e.hp>0){
                    if(e.mind.victim<0)++unaware;else ++attentive[e.mind.victim];
                    if(e.moving>.12f){
                        const float angle=std::atan2(e.dir.x,e.dir.z);
                        int bucket=int((angle+3.14160f)*8/6.28320f)%8;
                        headings|=1u<<bucket;
                    }
                }
                int distinct=0;for(int i=0;i<8;i++)if(headings&(1u<<i))++distinct;
                highestBearingCount=distinct>highestBearingCount?distinct:highestBearingCount;
            }
        }
        // The caster who wakes an unaware creature earns its immediate attention.
        // Forest guardians may already have killed or stunned the first walker.
        Actor* walker=nullptr;
        for(auto& actor:g.dead)if(actor.hp>1&&actor.stun<=0){walker=&actor;break;}
        assert(walker);
        auto& e=*walker;e.mind.grudge=0;e.mind.victim=-1;g.damage(e,1,false,2);
        assert(e.mind.victim==2);
        g.party[2].hp=0;g.shamble(e,.02f);assert(e.mind.victim!=2);
    }
    std::printf("12 forest sieges: %d unaware samples; %d heading sectors; target samples %d/%d/%d/%d, melee hits %d/%d/%d/%d\n",
        unaware,highestBearingCount,attentive[0],attentive[1],attentive[2],attentive[3],teamHits[0],teamHits[1],teamHits[2],teamHits[3]);
    assert(unaware>20&&highestBearingCount>=6);
    for(int i=0;i<4;i++)assert(attentive[i]>5&&teamHits[i]>0);
}
