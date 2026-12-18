#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>
using namespace Night;

static Simulation g;

static void begin(int stage,int humans=1,bool fill=true,int hero=0){
    g.start(hero,4,9911);
    g.configureParty(humans,fill,1,false);
    g.opened=63;
    g.crossing.depth=stage>=4?2:stage>=2?1:0;
    g.rebuildMap();
    g.wave=stage+7;g.pending=1;g.living=0;g.spawn=10000;
    for(auto& e:g.dead)e={};
    g.nacre.serial=1;g.nacre.trial=1;g.nacre.flight=17;
    g.placeDragon(stage,5);
    for(int i=0;i<g.partySize();i++){
        auto& a=g.party[i];
        a.p=g.Resonators[0]+V{i==1?-3.6f:i==2?3.6f:0.f,i==3?3.4f:0.f};
        a.dir={0,-1};a.boost=1;
    }
    g.dragon.p=g.Resonators[0]+V{0,-11};
    g.orrery.time=-8;
}

// Put a companion squarely in each warning, leave the human stationary
// and let the real collision tests decide the outcome. No healing or DPS.
static void hazard(int stage,int serial,int move,float dt){
    const int humans=move==g.Starfall?2:1;
    begin(stage,humans);
    auto& ally=g.party[humans];
    const V p=g.Resonators[0];
    if(humans==2)g.party[1].p=p+V{3.6f,-.45f};
    ally.p=g.party[humans-1].p;
    ally.attack=100;
    if(move==g.Midnight||move==g.Meridian)ally.p.x+=3.6f;
    for(int i=humans+1;i<4;i++)g.party[i].hp=0;
    for(int i=0;i<humans;i++)g.party[i].hp=g.party[i].maxHp=500;
    g.dragon.p=p+V{0,-7};
    if(move==g.Toll){
        // A low partition blocks a straight retreat from the expanding ring.
        assert(g.activeMap.count<64);
        g.activeMap.walls[g.activeMap.count++]={p.x,p.z+2.6f,4,.4f,1};
        g.buildRoutes();
    }
    g.court.serial=serial;
    g.faceHuman();g.windCourtAttack();
    assert(g.court.move==move);
    if(move==g.Starfall)assert(g.court.marks==2);
    for(int tick=0;tick*dt<5&&(g.dragon.state==4||g.dragon.state==5);tick++){
        g.advanceDragon(dt);
        const V before=ally.p;
        g.allyAI(humans,dt);
        assert((before-ally.p).length()<=7*dt+.001f);
        assert(g.inBounds(ally.p)&&g.clear(ally.p,ally.p,.4f));
    }
    assert(g.dragon.state==3&&ally.hp==100);
    assert(!(g.court.hits&(1<<humans)));
    if(move==g.Midnight||move==g.Meridian)assert(g.resonatorAt(ally.p)>=0);
    else assert(g.party[0].hp<500);
    assert(!g.orrery.chart&&!g.orrery.fired);
}

// When the formation point itself is dangerous the escort must still
// move. In both cases the human can be hurt, with no automatic parry.
static void procession(bool regent){
    begin(1);
    g.wave=regent?4:1;g.pending=regent?26:1;
    auto& hero=g.party[0];
    hero.p={0,8};
    hero.dir=regent?V{-3.6f,.45f}.unit():V{0,-1};
    auto& ally=g.party[1];
    ally.p=hero.p;ally.attack=100;
    auto& enemy=*g.addDead({0,4},2);
    g.ink.cooldown=g.divers[0].cooldown=0;
    assert(g.regent(enemy)==regent);
    constexpr float dt=1.f/60;
    for(int j=0;j<180;j++){
        g.tickRegent(dt);g.tickBellDivers(dt);g.allyAI(1,dt);
    }
    assert(hero.hp<100&&ally.hp==100&&enemy.hp==enemy.maxHp);
    assert(!g.orrery.chart&&!g.orrery.fired);
}

// The player holds position to bait the Newt. Companions react only to
// the committed warning and have to walk out before the real hit check.
static void glassWarning(float dt,int humans,bool bite,bool dial){
    begin(5,humans);
    g.dragon.hp=0;g.dragonPhase(8,1);
    auto& hero=g.party[0];
    hero.p=dial?g.Resonators[0]:V{0,8};
    hero.hp=hero.maxHp=500;
    const int escort=humans;
    auto& ally=g.party[escort];
    ally.attack=100;
    for(int i=escort+1;i<4;i++)g.party[i].hp=0;
    g.wakeNewt();
    const auto& n=g.newt;
    assert(n.phase==g.Sounding&&!g.readOrrery(escort).active());
    const int warning=bite?g.Snap:g.Ripple;
    for(int tick=0;tick*dt<13&&n.phase!=warning;tick++){
        g.invulnerable=decay(g.invulnerable,dt);
        g.tickNewt(dt);
    }
    assert(n.phase==warning&&n.grounded==dial);
    ally.p=bite?n.point+n.facing*3.f:n.point;
    const auto plan=g.readOrrery(escort);
    assert(plan.active()==!dial);
    if(!dial)assert(g.orreryRisk(plan,escort,ally.p)>0);
    if(bite){
        assert(g.snapThreat(ally.p));
        assert(!g.orreryRisk(plan,escort,n.point-n.facing*2.f));
        assert(!g.orreryRisk(plan,escort,n.point+n.facing*7.f));
    }else if(!dial){
        // A bank shields an otherwise dangerous point inside the ring.
        const V safe=n.point+V{2,0};
        assert(g.orreryRisk(plan,escort,safe)>0);
        assert(g.activeMap.count<64);
        g.activeMap.walls[g.activeMap.count++]={n.point.x+1,n.point.z,.5f,2,1};
        assert(!g.orreryRisk(plan,escort,safe));
        --g.activeMap.count;
    }
    const float hp=hero.hp;
    // Start midway through the AI's polling interval.
    g.allies[escort].rethink=.1f;
    for(int tick=0;tick*dt<2&&n.phase==warning;tick++){
        g.tickNewt(dt);
        const V before=ally.p;
        g.allyAI(escort,dt);
        assert((before-ally.p).length()<=7*dt+.001f);
        assert(g.inBounds(ally.p)&&g.clear(ally.p,ally.p,.4f));
    }
    assert(n.phase!=warning&&ally.hp==100);
    assert(!g.readOrrery(escort).glass);
    assert(hero.hp==hp-(dial?0:bite?105:76));
    assert(!g.orrery.chart&&!g.orrery.fired);
}

// Reproduce a late wave without a horde. Only the player may jump, and
// turning off their dodges should still cost the party the fight.
static float duel(int hero,bool fill,bool dodge=true){
    begin(5,1,fill,hero);
    g.restoreProgress(totalXPForLevel(17),0);
    g.player(0).powerScale=1.5f;
    g.dragonPhase(2,1.65f);g.faceHuman();
    constexpr float dt=1.f/30;
    auto& a=g.party[0];
    const auto& d=g.dragon;
    const auto& c=g.court;
    int fallen=0,lost=0,ticks=0;
    float side=1;
    while(ticks<90*30&&!g.over&&d.hp>0){
        const V face=(d.p-a.p).unit();
        const bool step=dodge&&(c.move==g.Starfall||c.move==g.Hammer)&&d.state==4;
        if(step&&d.phase==0)side=a.p.x>0?-1.f:1.f;
        const bool jump=dodge&&c.move==g.Toll&&d.state==5&&(d.p-a.p).length()-d.phase*c.reach<4.5f;
        V v={step?side:0,0};
        const V home=g.Resonators[0]-a.p;
        if(dodge&&d.state==3&&home.length()>.25f)v=home.unit();
        bool up[4]={};
        for(int i=1;i<g.partySize();i++)up[i]=g.party[i].hp>0;
        g.step(dt,v,face,0,0,jump,false,true,false,{},false,true);
        for(int i=1;i<g.partySize();i++)if(g.party[i].hp<=0){
            if(up[i])fallen++;
            lost++;
        }
        ++ticks;
    }
    std::printf("Hero %d, fill %d, dodge %d, %.1fs, %d KOs, %.1f%% down\n",
                hero,fill,dodge,ticks*dt,fallen,100.f*lost/(3*ticks));
    if(!dodge)assert(g.over&&d.hp>0);
    else{
        assert(!g.over&&d.hp==0);
        assert(lost<ticks&&fallen<=4);
    }
    return ticks*dt;
}

int main(){
    for(int hz:{30,60,120}){
        const float dt=1.f/hz;
        hazard(1,0,g.Toll,dt);
        hazard(1,1,g.Hammer,dt);
        hazard(2,0,g.Undertow,dt);
        hazard(3,0,g.Sunbreak,dt);
        hazard(3,1,g.Moonfall,dt);
        hazard(3,2,g.Starfall,dt);
        hazard(4,0,g.Shears,dt);
        hazard(4,3,g.Shears,dt);
        hazard(4,1,g.Meridian,dt);
        hazard(5,0,g.Midnight,dt);
        hazard(5,5,g.Midnight,dt);
        for(int humans:{1,2}){
            glassWarning(dt,humans,false,false);
            glassWarning(dt,humans,false,true);
            glassWarning(dt,humans,true,false);
        }
    }
    procession(false);procession(true);
    duel(0,true,false);
    for(int hero=0;hero<4;hero++){
        const float solo=duel(hero,false);
        const float team=duel(hero,true);
        assert(team<solo-2.f);
    }
    std::puts("Orrery escorts passed court, diver, Regent, Glass Newt and final wave checks.");
}
