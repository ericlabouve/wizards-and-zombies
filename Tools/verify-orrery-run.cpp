// Input-only solo endurance run. The game owns progression, spawns, loot,
// combat, transitions and optional CPU companions. This is a skilled bot
// with full map awareness. These runs test whether a clear is possible.
// clang++ -std=c++17 -O2 Tools/verify-orrery-run.cpp -o .web-build/verify-orrery-run
// Defaults to fresh Sable, seed 113, Crown rush vs early relic or shield.
// --native  Unreal expedition prices, pacing and tap attacks
// --both    continue to the second Last Hour and require a world heal
// --alone   play without any CPU allies
// --sweep   four heroes x four seeds per route (48 runs by default)
// --late    add a Crown rush that collects both offerings in Dead Engine
// --steady  choose inputs every 200 ms instead of 100 ms
// --after   keep playing through the landing and one full new wave on Astra's World
// --six     play through the rewind and beyond (six waves after the crash)
// --rapid   test repeated quick taps when surrounded on the Strand
// --apex    wait near the top of each jump before striking instead
// --trace   print the wave and gate timeline for each run
#include "../Source/Nightward/Simulation.h"
#include <cstdio>
#include <cstring>
#include <cmath>
#include <initializer_list>
#include <algorithm>
#include <vector>

namespace {
using namespace Night;
constexpr int Hz=60;
constexpr int Timeout=1650; // seconds including mandatory cinematics
enum Route { Rush, Relic, Shield, Late };
const char* routes[]={"rush","relic","shield","late"};

struct Controls {
    V move={},face={0,-1};
    float pitch=0;
    int slot=-1;
    bool jump=false,use=false,focus=false;
};
struct Goal {
    V point;
    int interaction=-1;
};

// The controller can only read the world and choose the next inputs.
struct Pilot {
    Route route;
    float jumpGate=0;
    V momentum={};
    enum Room { Loom, Arcade, Archive, Well, Quay, Crown };

    int nextRoom(const Simulation& g)const{
        const auto open=[&](int i){return (g.opened&(1<<i))!=0;};
        // The first Crown destination is fixed. Relocations are announced.
        int room=g.dragon.room;
        if(route==Relic&&!open(Archive))room=Archive;
        if(route==Shield&&!open(Well))room=Well;
        if(open(room))return -1;
        // The Archive also has a connecting gate from the Crown.
        if(room==Archive&&!open(Loom)&&!open(Crown))return Loom;
        if(room==Well&&!open(Arcade))return Arcade;
        return room;
    }

    Goal approach(const Simulation& g,int room)const{
        const V p=g.party[0].p;
        Goal target{p};
        float best=1e6f;
        for(int i=0;i<g.arena().roomCount;i++){
            const Gate& gate=g.arena().seals[i];
            for(int j=0;j<gate.count;j++){
                const auto& gap=gate.holes[j];
                if(g.destination(i,j)!=room)continue;
                for(float side:{-1.8f,1.8f}){
                    const V q=V{gap.x,gap.z}+(gap.vertical?V{side,0}:V{0,side});
                    if(!g.accessible(q)||!g.clear(q,q,.44f))continue;
                    const float d=(q-p).length()+(g.clear(p,q,.41f)?0:5);
                    if(d<best){target={q,room==Crown?13:room+1};best=d;}
                }
            }
        }
        return target;
    }

    Goal destination(const Simulation& g,int foe)const{
        const V p=g.party[0].p;
        const auto& dragon=g.dragon;
        // In the final arena the remaining seals break on arrival. A fourth
        // route saves the detour for that moment and uses both shrines.
        const bool late=route==Late&&g.crossing.depth==2;
        if((route==Relic||late)&&(g.opened&(1<<Archive))&&!(g.blessings&2))return {g.arena().relic,7};
        if((route==Shield||late)&&(g.opened&(1<<Well))&&!(g.blessings&1))return {g.arena().altar,6};
        const int room=nextRoom(g);
        if(room>=0&&g.mana>=g.arena().seals[room].cost)return approach(g,room);
        if(g.dragonTarget()||dragon.state==1||dragon.state==2){
            V toBoss=dragon.p-p;
            if(!g.clear(p,dragon.p)||toBoss.length()>16)return {dragon.p};
            // Draw the guardian onto the open beach to leave escape lanes.
            if(p.length()>9)return {g.Resonators[0]};
            V side={toBoss.z,-toBoss.x};
            return {p+side.unit()*3+toBoss.unit()*(toBoss.length()-8)};
        }
        // Shards are physical drops. Chase large clusters, then singles,
        // even during the rest between waves. Pick up blue orbs if low.
        Goal target{p};float best=1e6f;
        for(int i=0;i<g.shardPileCount;i++){
            const auto& pile=g.shardPiles[i];
            if(!pile.mask&&(!pile.orbMask||g.castMana>25))continue;
            if(!g.accessible(pile.p))continue;
            float score=(pile.p-p).length()+(g.clear(p,pile.p,.41f)?0:5);
            if((pile.mask&(pile.mask-1)))score-=4;
            if(!pile.mask)score+=4;
            if(score<best){target={pile.p};best=score;}
        }
        if(best<1e6f)return target;
        if(foe>=0)return {g.dead[foe].p};
        return {g.Resonators[0]};
    }

    Controls think(const Simulation& g){
        Controls c;
        const auto& a=g.party[0];const V p=a.p;
        const auto& d=g.dragon;
        if(g.whaleScene()||g.courtScene()||g.descending())return c;
        int foe=-1,target=-1;float distance=1000,visible=1000;
        for(int i=0;i<MaxDead;i++){
            const auto& e=g.dead[i];
            if(e.hp<=0||e.pact)continue;
            const float r=(p-e.p).length();
            if(r<distance){distance=r;foe=i;}
            if(r<visible&&r<35&&g.visibleEnemy(p,e)){target=i;visible=r;}
        }
        if(g.dragonTarget()&&visible>4.5f&&g.clear(p,d.p)&&(p-d.p).length()<32)target=MaxDead;
        const Goal task=destination(g,foe);
        const V goal=task.point;
        if(task.interaction>=0&&task.interaction==g.nearby()&&g.buyDelay<=0){
            c.use=true;c.face=(goal-p).unit();return c;
        }
        if((goal-p).length()>.35f)c.move=g.pursue(p,goal);
        c.face=target>=0?(g.targetPoint(target)-p).unit():c.move;
        if(c.face.length()<.1f)c.face=a.dir;
        if(target>=0){
            c.focus=true;c.slot=0;
            const V aim=g.targetPoint(target);
            const float y=target==MaxDead?.5f+2.45f*(d.scale-1):g.dead[target].entryLift-.8f;
            c.pitch=clamp((y+g.terrainRise(aim)-g.terrainRise(p)-g.jumpHeight)/((aim-p).length()+3.6f),-.55f,.55f);
            const auto ready=[&](int slot){
                return (g.learned&(1<<slot))&&g.cooldown[slot]<=0&&g.castMana>=spellManaCost(slot)+6;
            };
            const bool boss=target==MaxDead;
            if(a.type==3&&boss&&d.hex<=0&&ready(3))c.slot=3;
            else if(a.type==2&&a.hp<a.maxHp-40&&ready(1))c.slot=1;
            else if(a.type==0&&a.shield<10&&ready(1)&&(visible<4||d.state==4))c.slot=1;
            else if(a.type==1&&a.shield<10&&ready(3)&&(visible<4||d.state==4))c.slot=3;
            else if(a.type==0&&visible<6&&ready(2))c.slot=2;
            else if(a.type==1&&visible<5&&ready(2))c.slot=2;
            else if(a.type==3&&visible<5&&ready(2))c.slot=2;
        }
        // Move out of a telegraphed strike. The existing ally helper sees
        // the same marked circles and beams, but a human can also jump.
        auto plan=g.readOrrery(0);
        if(plan.move==g.Toll){
            plan.move=0;
            const float eta=(p-d.p).length()/g.court.reach*1.35f+
                (d.state==4?d.duration-d.elapsed:-d.elapsed);
            if(eta<.31f&&eta>0)c.jump=true;
        }
        if(plan.bell){
            for(const auto& b:g.divers)if(&b.center==plan.bell){
                float eta=(p-b.center).length()/g.BellRadius*g.BellTravel+
                    (b.phase==g.BellDraw?g.BellWindup:0)-b.elapsed;
                if(eta<.31f&&eta>0)c.jump=true;
            }
            plan.bell=nullptr;
        }
        if(g.orrery.speed>0&&!(g.orrery.crossed&1)&&g.resonatorAt(p)<0){
            float eta=(p.dot(g.tideHeading())-g.tideFront())/g.orrery.speed;
            if(eta<.34f&&eta>0)c.jump=true;
        }
        // Compare a short step in each direction against the visible
        // telegraphs and nearby undead. Keep momentum through narrow gaps.
        if(plan.active()||distance<6||g.dragonTarget()){
            float best=-1e6f;V move={};
            for(int i=0;i<=16;i++){
                const float angle=i*.39269908f;
                const V dir=i==16?V{}:V{std::cos(angle),std::sin(angle)};
                const V test=p+dir*2.1f;
                if(!g.inBounds(test)||!g.clear(p,test,.405f)||!g.accessible(test))continue;
                float score=dir.dot(c.move)+dir.dot(momentum)*.6f-12*g.orreryRisk(plan,0,test);
                if(!g.clear(p,p+dir*4,.405f))score-=.45f;
                for(const auto& e:g.dead){
                    if(e.hp<=0||e.pact||e.entrySlot||e.stun>.3f)continue;
                    const float gap=(p-e.p).length();
                    if(gap>8)continue;
                    const float r=(test-e.p).length();
                    const float desired=e.type==2?5:4.5f;
                    score-=2*high(0,desired-r)+4*high(0,2.2f-r)+high(0,2-((test+p)*.5f-e.p).length());
                }
                if(g.dragonTarget()&&g.clear(p,d.p)&&!g.clear(test,d.p))score-=.8f;
                if(score>best){best=score;move=dir;}
            }
            c.move=move;
        }
        momentum=c.move;
        if(jumpGate>0&&g.onStrand()&&distance<3.8f&&(g.jumpHeight==0||g.jumpHeight>jumpGate))c.jump=true;
        // Manual aiming lets us sprint during a cast. Focus on isolated
        // ranged targets when there is enough room to slow down.
        if(distance<6||g.orreryRisk(plan,0,p)>0||g.dragonTarget()||
           g.cooldown[0]>.14f||g.castMana<3)c.focus=false;
        return c;
    }
};

struct Result {
    bool clear=false,continued=false;
    int landed=0;
    int wave=0,kills=0,slain=0,crownWave=0,paid=0,tideJumps=0,catches=0,hits=0;
    float time=0,crown=0,relic=0,shield=0,started[6]={},fallen[6]={};
    float fight(int i)const{return fallen[i]-started[i];}
};

// Timing includes the introductions, descents, intermissions and daybreak.
// A guardian's fight clock begins when it first becomes targetable.
Result run(unsigned seed,Route route,int hero,int think,bool trace,int more,float gate,bool fill,bool native,bool both){
    const bool after=more>0||both;
    static Simulation g;
    g.start(hero,4,seed,native);
    g.configureParty(1,fill,0,false);
    Pilot pilot{route,gate};
    Controls c;
    Result r;
    int lastWave=0,impacts=0,lastGuardian=0;
    float elapsed=0;
    if(trace)std::printf("\n%s, %s, seed %u\n",roster[hero].name,routes[route],seed);
    for(int frame=0;frame<Hz*(both?2*Timeout:Timeout)&&!g.over;frame++){
        if(frame%think==0)c=pilot.think(g);
        const bool crossed=g.orrery.crossed&1;
        const int oldDepth=g.crossing.depth;
        // Same input path as the solo Web bridge, with Endless auto aim
        // enabled when focusing. Jump and interact are single button presses.
        g.step(1.f/Hz,c.move,c.face,c.pitch,c.slot,c.jump,c.use,c.focus,!c.focus,{},false,c.focus);
        if(native&&c.slot==0)c.slot=-1;
        c.jump=c.use=false;
        elapsed=float(frame+1)/Hz;
        if(!r.clear){r.time=elapsed;r.wave=g.wave;r.kills=g.kills;}
        if(!r.clear&&!crossed&&(g.orrery.crossed&1)){
            if(g.orrery.outcome[0]>0)++r.catches;
            else if(g.orrery.outcome[0]==-2)++r.tideJumps;
            else ++r.hits;
        }
        const auto& d=g.dragon;
        const int ordinal=g.crossing.revolutions*6+d.round;
        if(trace&&g.dragonTarget()&&ordinal>6&&ordinal>lastGuardian)
            std::printf(" %6.1fs w%02d L%02d G%d return engaged (%5.0f hp)\n",elapsed,g.wave,g.characterLevel,d.round,d.hp);
        if(g.dragonTarget())lastGuardian=ordinal;
        const bool engage=g.dragonTarget()&&r.started[d.round-1]==0;
        if(engage)r.started[d.round-1]=elapsed;
        const bool defeat=g.dragonsSlain()>r.slain;
        if(defeat){r.slain=g.dragonsSlain();r.fallen[r.slain-1]=elapsed;}
        const char* note=nullptr;
        for(int i=0;i<g.eventCount;i++){
            const auto& e=g.events[i];
            if(e.type==SaltBreak)++impacts;
            if(!r.clear&&e.type==Opened){
                const auto& gate=g.arena().seals[e.slot-1];
                note=gate.name;
                r.paid+=gate.cost;
                if(e.slot==6){r.crown=r.time;r.crownWave=g.wave;}
            }else if(!r.clear&&e.type==Offering){
                if(e.slot==6){note="shield";r.shield=r.time;}
                if(e.slot==7){note="relic";r.relic=r.time;}
            }
        }
        if(!note&&oldDepth!=g.crossing.depth)note=g.crossing.depth==1?"Inverted Sea":g.onStrand()?"Astra's World":g.crossing.depth==0?"Salt Wake again":"Dead Engine";
        if(!note&&lastWave!=g.wave)note="new wave";
        if(engage)note="engaged";
        if(defeat)note="defeated";
        if(!r.clear&&g.firstLight()>=1&&r.slain==5&&!g.over){
            r.clear=true;
            note="daybreak";
        }
        // Count complete waves only, starting after the landing wave.
        if(g.onStrand()&&!r.landed)r.landed=g.wave;
        if(both&&g.won){r.continued=true;note="World healed";}
        else if(!both&&after&&!r.continued&&r.clear&&r.landed&&g.wave>=r.landed+more&&g.pause>0&&!g.over){
            r.continued=true;
            note=g.crossing.revolutions?"Second cycle wave cleared":"Strand wave cleared";
        }
        if(g.over)note="party lost";
        if(trace&&note)std::printf(" %6.1fs w%02d L%02d %3.0f hp %3d shards G%d (%5.0f hp) %s\n",
            elapsed,g.wave,g.characterLevel,g.party[0].hp,g.mana,d.round,d.hp,note);
        if(r.clear&&(!after||r.continued))break;
        lastWave=g.wave;
    }
    std::printf("%s %-6s seed=%u hero=%s %.1fs wave=%d crown=%.1fs/w%d spent=%d "
        "relic=%.1fs shield=%.1fs kills=%d tides(catch/jump/hit)=%d/%d/%d guardians=%d fallen/fight(s)",
        r.clear?"DAWN ":g.over?"DEATH":"LIMIT",routes[route],seed,roster[hero].name,r.time,
        r.wave,r.crown,r.crownWave,r.paid,r.relic,r.shield,r.kills,r.catches,r.tideJumps,r.hits,r.slain);
    for(int i=0;i<r.slain;i++)std::printf(" %.1f/%.1f",r.fallen[i],r.fight(i));
    if(after&&r.clear)std::printf(" | post-daybreak %s at %.1fs wave=%d kills=%d impacts=%d",
        r.continued?"Survival target met":g.over?"died":"timeout",elapsed,g.wave,g.kills,impacts);
    std::puts("");
    return r;
}

struct Sample {
    std::vector<Result> wins;
    int count=0,continued=0;
    template<class Read> float median(Read read)const{
        std::vector<float> sorted;
        for(const auto& r:wins)sorted.push_back(read(r));
        std::sort(sorted.begin(),sorted.end());
        return (sorted[(sorted.size()-1)/2]+sorted[sorted.size()/2])*.5f;
    }
    void summary(Route route,bool after)const{
        std::printf("%-6s %zu/%d clear",routes[route],wins.size(),count);
        if(after)std::printf(", %d met the survival target",continued);
        if(!wins.empty()){
            std::printf(" | clear medians %.1fs, wave %.1f, Crown %.1fs, fights(s)",
                median([](const Result& r){return r.time;}),median([](const Result& r){return r.wave;}),
                median([](const Result& r){return r.crown;}));
            for(int i=0;i<5;i++)std::printf(" %.1f",median([i](const Result& r){return r.fight(i);}));
        }
        std::puts("");
    }
};
}

int main(int argc,char** argv){
    bool fill=true,native=false,both=false,sweep=false,trace=false,late=false,after=false;
    int think=Hz/10,waves=1;
    float gate=0;
    for(int i=1;i<argc;i++){
        if(!std::strcmp(argv[i],"--native"))native=true;
        else if(!std::strcmp(argv[i],"--both"))both=after=true;
        else if(!std::strcmp(argv[i],"--late"))late=true;
        else if(!std::strcmp(argv[i],"--alone"))fill=false;
        else if(!std::strcmp(argv[i],"--after"))after=true;
        else if(!std::strcmp(argv[i],"--six")){after=true;waves=6;}
        else if(!std::strcmp(argv[i],"--rapid")){after=true;gate=.45f;}
        else if(!std::strcmp(argv[i],"--apex")){after=true;gate=1.4f;}
        else if(!std::strcmp(argv[i],"--trace"))trace=true;
        else if(!std::strcmp(argv[i],"--sweep"))sweep=true;
        else if(!std::strcmp(argv[i],"--steady"))think=Hz/5;
        else{
            std::fprintf(stderr,"usage: %s [--native] [--both] [--sweep] [--alone] [--steady] [--trace] [--late] [--after] [--six] [--rapid|--apex]\n",argv[0]);
            return 2;
        }
    }
    std::printf("%s | %d Hz | decisions every %d ms\n",fill?"Solo + CPU fill":"Solo",Hz,1000*think/Hz);
    Sample samples[4];
    int won=0;
    for(auto route:{Rush,Relic,Shield,Late}){
        if(!late&&route==Late)continue;
        auto& sample=samples[route];
        for(unsigned seed:{7u,113u,441u,908u})for(int hero=0;hero<4;hero++){
            if(!sweep&&(seed!=113||hero!=3))continue;
            const Result r=run(seed,route,hero,think,trace,after?waves:0,gate,fill,native,both);
            ++sample.count;
            if(r.clear){
                sample.wins.push_back(r);
                if(r.continued)++sample.continued;
                if(!after||r.continued)++won;
            }
        }
    }
    if(sweep)for(auto route:{Rush,Relic,Shield,Late}){
        if(samples[route].count)samples[route].summary(route,after);
    }
    // A successful playthrough is the regression check. A bot loss on
    // another route is useful pacing data, not proof of a broken level.
    return won?0:1;
}
