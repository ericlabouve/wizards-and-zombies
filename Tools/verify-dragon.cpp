#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <cstdio>
#include <cmath>
#include <initializer_list>
using namespace Night;
static Simulation g;
static int allRooms(){return (1<<g.arena().roomCount)-1;}
static void tick(int slot=-1,bool use=false){
    auto dir=(g.dragon.p-g.party[0].p).unit();
    g.step(.016f,{0,0},dir,0,slot,false,use,false,false);
}
static void encounter(int map,int hero){
    g.start(hero,map,1431);auto& d=g.dragon;
    assert(d.state==0&&d.maxHp>1000&&g.nearby()!=8);
    const V spawn=g.party[0].p;
    g.party[0].p=d.lair+V{0,4.35f};
    assert(!g.accessible(g.party[0].p));g.discoverDragon();assert(d.state==0&&g.nearby()!=8);
    g.opened=allRooms();g.rebuildMap();
    assert(g.clear(g.party[0].p,d.lair,.41f));g.discoverDragon();
    assert(d.state==1&&g.nearby()!=8);
    float before=d.hp;g.damageDragon(1000,true);assert(d.hp==before);
    for(auto& e:g.dead)e={};
    g.living=0;g.pending=15;g.spawn=1000;
    for(int i=1;i<4;i++){g.party[i].p=g.party[0].p+V{float(i-2),1};g.party[i].attack=1000;}
    // Opened room wakes on the same three-second delay even while the player stays outside it.
    V home=g.party[0].p;
    g.party[0].p=spawn;
    tick(-1,true);assert(d.state==1);
    for(int i=0;i<185;i++)tick();
    assert(d.state==1&&!g.inLair(g.party[0].p));
    while(d.state==1)tick();
    assert(d.state==2);
    g.party[0].p=home;
    bool roar=false;for(int i=0;i<g.eventCount;i++)if(g.events[i].type==DragonWake)roar=true;
    assert(roar);
    for(int n=0;n<200&&d.state==2;n++)tick();
    assert(d.state==3);tick();assert(g.target==MaxDead);
}
static void checkFarLairAttack(int map){
    constexpr V distant[]={{21.5f,-22.5f},{-11.f,-12.f},{15.5f,-.5f}};
    g.start(0,map,329);g.opened=allRooms();g.rebuildMap();
    const V place=distant[map];g.party[0].p=place;
    for(auto& actor:g.dead)actor={};
    for(int i=1;i<4;i++)g.party[i].hp=0;
    g.living=0;g.pending=1;g.spawn=1000;g.discoverDragon();
    g.advanceDragon(3.01f);assert(g.dragon.state==2);
    bool inFlame=false;
    for(int frame=0;frame<700&&!inFlame;frame++){
        g.advanceDragon(1.f/30);
        assert(g.inLair(g.dragon.p));
        inFlame=g.dragon.state==5&&g.inFire(place);
    }
    assert(inFlame);
}
static void checkRoomChoice(int map){
    g.start(0,map,718);
    for(int room=0;room<arenas[map].roomCount;room++){
        for(int mask=0;mask<=allRooms();mask++)if(mask&(1<<room)){
            g.opened=mask;g.rebuildMap();
            g.placeDragon(1,room);g.relocateDragon();
            const int next=g.dragon.room;
            assert(next!=room);
            assert(mask==allRooms()?g.dragon.state==1:g.dragon.state==0&&!(mask&(1<<next)));
            const auto portal=g.entry(g.entryCount()-1);
            assert(portal.region==next); // both are inside the same unlockable area.
            g.opened|=1<<next;g.rebuildMap();
            assert(g.inLair(portal.sill)&&g.inLair(g.dragon.lair));
            assert(g.clear(portal.sill,portal.sill,.52f)&&g.clear(g.dragon.lair,g.dragon.lair,1.4f));
        }
    }
}
static void checkLineage(int map){
    encounter(map,0);
    g.opened=2;g.rebuildMap();g.invulnerable=1000;
    auto& d=g.dragon;
    const float base=d.maxHp;
    constexpr float original[]={1460,1650,1380};
    assert(base==3*original[map]&&g.dragonsSlain()==0);
    for(int round=1;round<=2;round++){
        g.clearShardPiles();
        const int oldRoom=d.room,oldXP=g.xp;
        g.damageDragon(100000,true);
        assert(g.dragonsSlain()==round&&d.state==9&&d.lootCount>=10&&d.lootCount<=12&&g.xp==oldXP+240);
        const int count=d.lootCount;
        int visible=0;
        for(int frame=0;frame<180&&d.state==9;frame++){
            for(int j=0;j<count;j++){
                V p;float h=-1;
                if(g.flyingShard(j,p,h)){assert(h>=0);visible|=1<<j;}
            }
            g.advanceDragon(.025f);
        }
        assert(visible==(1<<count)-1&&d.state==10&&g.shardPileCount==count);
        for(int i=0;i<count;i++){
            const auto& pile=g.shardPiles[i];
            assert(pile.mask==1&&pile.orbMask==1&&g.clear(pile.p,pile.p,.05f));
        }
        g.nextWave();
        assert(g.dragonsSlain()==round&&d.round==round+1&&d.room!=oldRoom&&d.state==0);
        assert(d.maxHp==base*(round==1?1.5f:2.25f));
        g.opened|=1<<d.room;g.rebuildMap();g.discoverDragon();
        assert(d.state==1);g.advanceDragon(3.01f);g.advanceDragon(1.66f);assert(d.state==3);
    }
    g.clearShardPiles();
    g.damageDragon(1e6,true);
    assert(g.dragonsSlain()==3&&d.state==7&&d.round==3&&g.shardPileCount==1);
    g.advanceDragon(2.11f);assert(d.state==11&&g.hordeFrozen());
    for(auto& enemy:g.dead)enemy={};
    g.living=0;g.addDead({0,7},0);const V frozen=g.dead[0].p;
    for(int i=0;i<80;i++)tick();
    assert((g.dead[0].p-frozen).length()==0&&d.state==11);
    g.advanceDragon(2.2f);
    assert(d.state==12&&d.round==4&&d.scale==2&&d.power==4.5f&&d.maxHp==base*4.5f&&d.height==(map==1?-6*d.scale:42)&&g.hordeFrozen());
    for(int i=0;i<80;i++)tick();
    assert((g.dead[0].p-frozen).length()==0&&d.state==12&&d.height>0&&d.height<42);
    g.advanceDragon(3);assert(d.state==2&&std::abs(d.height)<.001f&&!g.hordeFrozen());
    g.advanceDragon(1.66f);
    // Face the wizard, telegraph one claw and commit a single hit on contact.
    V offset{};
    for(V v:{V{2,0},V{-2,0},V{0,2},V{0,-2}})if(g.clear(d.p,d.p+v,.45f)&&g.inLair(d.p+v)){offset=v;break;}
    assert(offset.length()>1);
    g.party[0].p=d.p+offset;g.party[0].shield=300;g.party[0].shieldTime=99;g.invulnerable=0;
    g.advanceDragon(.4f);assert(d.state==13&&g.dragonTarget());g.advanceDragon(.45f);
    assert(g.party[0].shield==300);
    g.advanceDragon(.25f);assert(g.party[0].shield==300-14*d.power);
    g.advanceDragon(.5f);assert(d.state==3&&g.party[0].shield==300-14*d.power);
    const auto mother=d;
    g.damageDragon(1e6,true);assert(d.state==7&&d.round==4&&g.dragonsSlain()==4);
    g.advanceDragon(2.11f);assert(d.state==11&&!g.hordeFrozen()&&g.hordeFleeing());
    g.advanceDragon(2.2f);
    assert(d.round==5&&d.state==12&&d.height==(map==1?-6*d.scale:42)&&g.hordeFleeing()&&g.dragonsSlain()==4);
    assert(d.room==mother.room&&g.inLair(d.p)&&d.scale==mother.scale*1.5f&&d.power==mother.power*1.5f);
    assert(d.maxHp==mother.maxHp*1.5f&&d.hp==d.maxHp&&d.range==mother.range*1.5f);
    g.advanceDragon(1.5f);assert(d.height>0&&d.height<42&&!g.dragonTarget());
    g.advanceDragon(d.duration-1.5f);assert(d.state==2&&std::abs(d.height)<.001f&&!g.hordeFleeing()&&g.fearLair());
    g.advanceDragon(1.7f);g.invulnerable=0;g.party[0].p=d.p+offset;g.party[0].shield=300;
    g.advanceDragon(.4f);assert(d.state==13&&g.dragonTarget());g.advanceDragon(.7f);
    assert(g.party[0].shield==300-14*mother.power*1.5f);
    g.damageDragon(1e6,true);g.damageDragon(1e6,true);
    assert(g.dragonsSlain()==5&&d.state==7&&!g.fearLair());
    g.advanceDragon(2.11f);assert(d.state==8);g.nextWave();assert(d.state==8&&!g.over&&!g.won);
}
static void checkParentBreath(int map,int round){
    g.start(0,map,138);g.opened=allRooms();g.rebuildMap();
    g.placeDragon(round,1);auto& d=g.dragon;
    g.dragonPhase(3,.32f);
    V route{};
    float range=8;
    for(int i=0;i<72;i++){
        const float angle=float(i)*6.2831853f/72;
        const V dir={std::sin(angle),std::cos(angle)};
        const V to=d.p+dir*range;
        if(g.inLair(to)&&g.clear(d.p,to,.48f)){route=dir;break;}
    }
    assert(route.length()>0);
    g.party[0].p=d.p+route*8;g.party[0].shield=300;g.party[0].shieldTime=120;g.invulnerable=0;
    const V initial=d.p;
    for(int n=0;n<200&&d.state==3;n++)g.advanceDragon(.025f);
    assert((d.p-initial).length()>.1f&&d.state==4);
    for(int n=0;n<150&&d.state==4;n++)g.advanceDragon(.02f);
    assert(d.state==5&&g.inFire(g.party[0].p));g.advanceDragon(.02f);
    assert(g.party[0].shield==300-d.power*(map==1?20.f:14.f));
    // Mounted rays through the dragon's raised head and upper body should acquire her.
    g.centaur.riding=true;auto sight=AimRay{{},route*-1,2.3f,(2.45f*d.scale-2.3f)/8};
    assert(g.aim(g.party[0].p,route*-1,.28f,true,sight)==MaxDead);
}
static void checkParentReward(int map,int round){
    const int minimum=round==4?50:75,maximum=round==4?60:90;
    const int piles=round==4?Simulation::MotherPiles:Simulation::FatherPiles;
    unsigned payouts=0;
    for(int seed=1;seed<=128;seed++){
        g.start(0,map,seed*2654435761u);g.opened=allRooms();g.rebuildMap();
        g.placeDragon(round,1);g.dragonPhase(3,.5f);
        const V far={0,8};
        g.party[0].p=far+V{0,3};
        for(int i=0;i<Simulation::MaxShardPiles;i++)g.dropShards(far,1);
        const int oldPiles=g.shardPileCount;
        assert(oldPiles==Simulation::MaxShardPiles-Simulation::MotherPiles-Simulation::FatherPiles);
        const int balance=g.mana;
        g.damageDragon(1e6,false);
        const int count=g.dragon.lootCount;
        assert(count>=minimum&&count<=maximum&&g.mana==balance);
        payouts|=1u<<(count-minimum);
        assert(g.shardPileCount==oldPiles+piles);
        V centers[Simulation::FatherPiles];
        int dropped=0;
        for(int i=oldPiles;i<g.shardPileCount;i++){
            const auto& pile=g.shardPiles[i];assert(pile.mask==pile.orbMask);centers[i-oldPiles]=pile.p;
            for(int j=0;j<12;j++)if(pile.mask&(1u<<j)){
                const auto shard=pile.p+Simulation::ShardOffsets[j];
                assert(g.accessible(shard)&&g.clear(g.dragon.p,shard,.02f));++dropped;
            }
        }
        assert(dropped==count);
        for(int i=0;i<piles;i++){g.party[1].p=centers[i];g.collectShards();}
        assert(g.mana==balance);
        g.castMana=0;
        for(int i=0;i<piles;i++){g.party[0].p=centers[i];g.collectShards();}
        assert(g.castMana==count);
        assert(g.mana==balance+count&&g.shardPileCount==oldPiles);
    }
    assert(payouts==(1u<<(maximum-minimum+1))-1);
}
static void checkPanic(int map){
    for(int room=0;room<arenas[map].roomCount;room++){
        g.start(0,map,1984);g.opened=allRooms();g.rebuildMap();
        g.configureParty(1,false,1,false);g.invulnerable=1000;
        for(auto& e:g.dead)e={};
        g.living=g.pending=0;
        // Keep neutral guardians from killing runners during the escape check.
        for(auto& tree:g.trees)tree={};
        g.placeDragon(4,room);g.dragonPhase(3,.3f);
        auto& d=g.dragon;
        g.party[0].p=d.p;
        assert(g.spawnAtEntry(0,0,1,.45f));
        const int portal=g.entryCount()-1;
        assert(g.spawnAtEntry(portal,0,1,0));
        // Pyre's final arrival frightens the Caldera even after an encounter
        // elsewhere. Start a runner at the vent's portal in that case.
        if(map==1)g.dead[1].p=g.dragonSites[map][1].portal;
        Actor& fleeing=g.dead[1];
        const V from=fleeing.p;
        fleeing.mind.victim=0;fleeing.casting=.35f;
        g.damageDragon(1e6,true);g.advanceDragon(2.11f);
        const int feared=map==1?1:room;
        assert(g.hordeFleeing()&&!g.hordeFrozen()&&g.dragonRegion(d.p)==feared);
        for(int i=0;i<=portal;i++)if(g.entry(i).region==feared)
            assert(!g.entryActive(i)&&!g.spawnAtEntry(i,0,1,0));
        const int kills=g.kills;
        tick();
        assert((fleeing.p-d.p).length()>(from-d.p).length()&&fleeing.mind.victim==-1&&!fleeing.casting);
        for(int i=0;i<90;i++)tick();
        assert(!g.dead[0].hp&&g.living==1&&g.pending==1&&g.kills==kills);
        for(int i=0;i<900;i++){
            tick();
            if(!g.fearedRoom(fleeing.p))break;
        }
        assert(!g.fearedRoom(fleeing.p));
        for(int i=0;i<500;i++){
            tick();
            assert(!g.fearedRoom(fleeing.p));
            for(const auto& e:g.dead)if(e.hp>0&&e.entrySlot)assert(g.entry(e.entrySlot-1).region!=g.dragonRegion(d.p));
        }
        assert(g.living==2&&g.pending==0&&g.kills==kills&&g.fearLair());
        for(auto& e:g.dead)if(e.hp>0)g.damage(e,1e6,false);
        tick();assert(g.pause>0);
        g.damageDragon(1e6,true);
        assert(!g.fearLair()&&g.entryActive(portal));
        for(int i=0;i<600;i++)tick();
        assert(g.wave==2&&d.state==8&&g.living+g.pending==20);
    }
}
static void checkRoaming(int map){
    g.start(0,map,901);
    g.configureParty(2,false,1,false);
    g.party[0].hp=0; // Follow the living wizard, even if the fallen one is nearby.
    auto& d=g.dragon;
    const V spawn=g.party[0].p;
    const int route=map==1?18:3,portal=g.entryCount()-1;
    for(int mask:{route,allRooms()}){
        g.opened=mask;g.rebuildMap();
        for(int round=1;round<=5;round++){
            g.placeDragon(round,1);
            g.party[0].p=d.lair;
            g.party[1].p=mask==route?spawn:g.dragonSites[map][map==1?2:4].nest;
            g.discoverDragon();g.advanceDragon(3.1f);
            assert(d.state==2&&d.walked==0&&d.walkSpeed==0);
            g.advanceDragon(1.7f);
            float walked=0;
            for(int frame=0;frame<1000&&d.state==3;frame++){
                const V prev=d.p;
                g.advanceDragon(.05f);
                const V step=d.p-prev;
                assert(g.accessible(d.p)&&g.inBounds(d.p)&&g.clear(prev,d.p,1.14f));
                assert(std::abs(step.length()-d.walkSpeed*.05f)<.0001f);
                if(d.walkSpeed>0)assert(step.dot(d.dir)>0);
                walked+=step.length();
            }
            assert((d.state==4||d.state==13)&&!g.inLair(d.p));
            assert(d.walkSpeed==0&&walked>5&&std::abs(d.walked-walked)<.001f);
            V committed=d.p;
            g.advanceDragon(.4f);
            assert((d.p-committed).length()==0);
        }
    }
    // The fear effect follows Big Daddy to the starting court, leaving
    // the original lair open to reinforcements. No spawn slot is lost.
    d.p=spawn;
    assert(g.fearedRoom(d.p)&&!g.fearedRoom(d.lair));
    assert(!g.entryActive(0)&&!g.entryActive(1)&&g.entryActive(portal));
    assert(g.hordeCanHunt(g.party[1]));
    g.party[1].p=d.p;
    assert(!g.hordeCanHunt(g.party[1]));
    // Shards from takeoff and family rewards shouldn't end up behind walls.
    const int bound=int(g.mapLimit());
    for(int x=-bound;x<=bound;x+=2)for(int z=-bound;z<=bound;z+=2){
        const V p{float(x),float(z)};
        if(!g.clear(p,p,1.14f))continue;
        d.p=p;
        for(int j=0;j<12;j++){
            const V landing=g.shardLanding(j);
            assert(g.inBounds(landing)&&g.accessible(landing)&&g.clear(p,landing,.54f));
        }
        for(float radius:{2.2f,3.3f}){
            const V landing=g.parentLanding(p,radius);
            assert(g.inBounds(landing)&&g.accessible(landing)&&g.clear(p,landing,.41f));
        }
    }
}
int main(){
    for(int m=0;m<3;m++){
        checkRoomChoice(m);checkLineage(m);checkPanic(m);checkRoaming(m);
        for(int r:{4,5}){checkParentBreath(m,r);checkParentReward(m,r);}
        checkFarLairAttack(m);encounter(m,0);auto& d=g.dragon;
        g.party[0].shieldTime=120;g.party[0].shield=100;
        for(int n=0;n<500&&d.state!=4;n++)tick();
        assert(d.state==4&&d.breathLength>1);
        const V aim=d.aim;
        tick();assert(d.aim.x==aim.x&&d.aim.z==aim.z);
        assert(g.inFire(g.party[0].p));
        const V mouth=d.p+aim*2.2f;
        assert(!g.inFire(mouth+V{-aim.z,aim.x}*4));
        while(d.state==4)tick();
        assert(d.state==5);tick();assert(g.party[0].shield<100&&g.party[0].hp==100);
        float shield=g.party[0].shield;g.invulnerable=1;
        for(int t=0;t<35;t++)tick();
        assert(g.party[0].shield==shield);
        // A closed slab blocks both the fire damage query and the drawn attack length.
        V barrier=mouth+aim*1.4f;
        auto& wallCount=g.activeMap.count;
        assert(wallCount<int(sizeof(g.activeMap.walls)/sizeof(g.activeMap.walls[0])));
        g.activeMap.walls[wallCount++]={barrier.x,barrier.z,1,1,3};
        assert(!g.inFire(mouth+aim*2.3f));assert(g.fireLength(mouth,aim)<1.45f);wallCount--;
        const int mana=g.mana,xp=g.xp;
        g.invulnerable=200;g.learned=7;
        for(int t=0;t<7000&&d.state!=9;t++)tick(0);
        assert(d.state==9&&g.mana==mana&&g.xp==xp+240&&(g.learned&8));
        assert(g.target!=MaxDead);g.damageDragon(1000,true);assert(d.state==9);
        for(int h=0;h<4;h++)for(int slot=0;slot<10;slot++){
            encounter(m,h);g.learned=1023;g.invulnerable=100;
            auto& spell=g.spell(slot);float start=g.dragon.hp;
            if(spell.kind==repel||spell.kind==nova||spell.kind==cone)
                g.party[0].p=d.p+V{0,2.1f};
            tick(slot);
            for(int t=0;t<190;t++)tick();
            if(spell.kind!=ward&&spell.kind!=haste&&spell.kind!=heal&&spell.kind!=sanctuary&&spell.kind!=curse)
                assert(g.dragon.hp<start);
            if(spell.kind==curse)assert(d.hex>0);
        }
        encounter(m,0);for(auto& a:g.party)a.attack=0;
        float before=d.hp;tick();assert(d.hp<before);
    }
    std::puts("All five dragon encounters passed on all maps: automatic wake, cross-room pursuit, room selection, 120 spell matchups, takeoff and individual loot, scaling, horde freeze and flight, lair exclusion, reinforcement and wave recovery, landing, fire and claw.");
}
