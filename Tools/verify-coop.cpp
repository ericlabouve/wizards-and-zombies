#include "../Source/Nightward/GripGesture.h"
#include <cassert>
#include <cstdio>
using namespace Night;
static Simulation g;
static constexpr float dt=1.f/60;
static void tick(V move={},V facing={0,-1},int spell=-1,int flags=0,int p1Spell=-1){
    g.secondInput(dt,move.x,move.z,facing.x,facing.z,-.05f,spell,flags);
    g.step(dt,{},g.party[0].dir,-.05f,p1Spell,false,false,false,false);
}
static void prepare(int map=0,int p2=3,bool cpu=false){
    g.start(0,map,914);g.configureParty(2,cpu,p2,false);
    for(auto& e:g.dead)e={};
    g.living=0;g.pending=1;g.spawn=10000;
}
static void verifyRoster(){
    for(int map=0;map<4;map++)for(int humans=1;humans<=2;humans++)for(int fill=0;fill<=1;fill++){
        g.start(0,map,55);g.configureParty(humans,fill,3,true);
        const int count=map!=3&&fill?4:humans;
        assert(g.partySize()==count&&g.localPlayers==humans);
        int mask=0;
        for(int i=0;i<4;i++){
            assert((g.party[i].hp>0)==(i<count));
            if(i<count){int bit=1<<g.party[i].type;assert(!(mask&bit));mask|=bit;}
        }
        if(humans==2)assert(g.party[1].type==3&&g.accessible(g.party[1].p));
    }
}
static void movement(){
    prepare();
    g.opened=31;g.rebuildMap();g.party[0].p={-12,-21};g.party[1].p={-11,-21};
    g.setSharedCamera(true);
    for(int n=0;n<245;n++)tick({1,0},{1,0});
    assert((g.party[1].p-g.party[0].p).length()>21.f && g.party[0].p.x==-12);
    g.setSharedCamera(false);for(int n=0;n<90;n++)tick({1,0},{1,0});
    assert((g.party[1].p-g.party[0].p).length()>21&&g.party[0].p.x==-12);
    const V roaming=g.party[1].p;
    g.setSharedCamera(true);
    assert((g.party[1].p-roaming).length()==0 && g.party[0].p.x==-12);
    tick({}, {1,0},-1,1);assert(g.second.jumpHeight>0&&!g.jumpHeight);
    const V anchor=g.party[1].p;for(int n=0;n<90;n++)tick();
    assert(!g.second.jumpHeight&&(g.party[1].p-anchor).length()==0);
}
static void verifyPartyRange(){
    for(int map=0;map<3;map++){
        prepare(map);g.opened=(1<<g.arena().roomCount)-1;g.rebuildMap();g.setSharedCamera(true);
        for(int who=0;who<2;who++){
            auto& hero=g.party[who];
            auto& partner=g.party[1-who];
            hero.p=g.arena().chest;partner.p=g.arena().relic;
            const V start=hero.p,other=partner.p;
            assert((start-other).length()>18.f);
            const V away=(start-other).unit()*5;
            const V destination=g.travel(start,away,.41f);
            assert((destination-start).length()>.01f);
            assert((g.boundedMove(who,start,destination,.41f)-destination).length()==0);
            g.setSharedCamera(false);g.setSharedCamera(true);
            assert((hero.p-start).length()==0 && (partner.p-other).length()==0);
        }
    }
    // Adventure still groups both players for the shared campaign camera.
    prepare(3);g.setSharedCamera(true);
    const V anchor=g.party[0].p;
    g.party[1].p=anchor+V{18,0};
    assert((g.boundedMove(1,g.party[1].p,anchor+V{20,0},.41f)-anchor).length()<=18.01f);
    g.setSharedCamera(false);g.party[1].p=anchor+V{21,0};g.setSharedCamera(true);
    assert((g.party[1].p-anchor).length()<2.f);
}
static void survivorRange(){
    for(int down=0;down<2;down++){
        prepare();g.opened=31;g.rebuildMap();g.setSharedCamera(true);
        auto& body=g.party[down];auto& survivor=g.party[1-down];
        body.p={-12,-21};survivor.p={-11,-21};
        g.wound(down,{},500);
        for(int n=0;n<300;n++){
            if(down)g.step(dt,{1,0},{1,0},0,-1,false,false,false,false);
            else tick({1,0},{1,0});
        }
        assert((body.p-survivor.p).length()>23.f);
        const V still=survivor.p;
        g.setSharedCamera(false);g.setSharedCamera(true);
        assert(body.p.x==-12 && (survivor.p-still).length()<.001f);
        g.pending=0;tick();
        assert(body.hp==body.maxHp&&(body.p-survivor.p).length()<2.f);
        assert((survivor.p-still).length()<.001f);
    }
}
static void lockOn(){
    prepare();g.setSharedCamera(true);
    g.party[0].p={2,8};g.party[1].p={-2,8};
    auto& a=*g.addDead({3,5},0);auto& b=*g.addDead({-3,5},0);
    a.hp=b.hp=500;a.stun=b.stun=100;
    auto focusTick=[](int slot){
        g.secondInput(dt,0,0,-1,0,0,slot,4);
        g.step(dt,{},{1,0},0,slot,false,false,true,false);
    };
    focusTick(0);
    assert(g.autoLocked&&g.second.autoLocked&&g.target==0&&g.second.target==1);
    a.p={-1,5};b.p={1,5};
    for(int i=0;i<15;i++)focusTick(-1);
    assert(g.target==0&&g.second.target==1&&a.hp<500&&b.hp<500);
    g.damage(a,1000,true);focusTick(-1);
    assert(g.target==1&&g.autoLocked);
    b.p={0,-10};focusTick(-1); // closed gate blocks both sight lines
    assert(g.target==-1&&!g.autoLocked&&g.second.target==-1);
    b.p={1,5};focusTick(-1);assert(g.autoLocked);
    tick();assert(!g.autoLocked&&!g.second.autoLocked);
    g.secondInput(dt,0,0,-1,0,0,-1,260);
    g.step(dt,{},{1,0},0,-1,false,false,true,false,{},false,true);
    assert(!g.autoLocked&&!g.second.autoLocked); // Always off in shared view
    g.setSharedCamera(false);focusTick(-1);
    assert(!g.autoLocked&&!g.second.autoLocked&&g.target==-1&&g.second.target==-1);
    g.secondInput(dt,0,0,-1,0,0,-1,260);
    g.step(dt,{},{1,0},0,-1,false,false,true,false,{},false,true);
    assert(g.autoLocked&&g.second.autoLocked); // Always on in split view
    prepare();g.configureParty(1,false,1,true);
    g.dragon.state=3;g.dragon.hp=100;g.dragon.p={-2,6};g.dragon.phase=2;
    g.step(dt,{},{1,0},0,-1,false,false,true,false);
    assert(!g.autoLocked&&g.target==-1); // solo focus stays manual by default
    g.step(dt,{},{1,0},0,-1,false,false,true,false,{},false,true);
    assert(g.autoLocked&&g.target==MaxDead);
}
static void combat(){
    prepare();g.party[0].p={0,9};g.party[0].dir={0,-1};
    g.party[1].p={-2,9};auto& e=*g.addDead({-2,5},0);e.stun=20;e.hp=e.maxHp=500;
    g.party[1].hp=70;bool seen=false;
    for(int n=0;n<30;n++){
        tick({},{0,-1},n==0?0:-1,0,n==0?1:-1);
        for(int i=0;i<g.eventCount;i++)if(g.events[i].type==Beam&&g.events[i].who==1)seen=true;
    }
    assert(seen&&e.hp==470&&g.party[1].hp>74&&g.party[0].shield==65&&g.party[1].shield==0);
    assert(g.gestureSlot==1&&g.second.gestureSlot==0&&g.cooldown[1]>10&&g.second.cooldown[1]==0);
    g.restoreProgress(5,0);g.restoreSecondProgress(195,128);g.damage(e,10000,true,1);
    assert(g.xp==25&&g.second.xp==215&&g.second.characterLevel==2&&g.second.learned==(128|15)&&g.learned==7);
    // A delayed field keeps its wizard's spell/owner even though P1 has a different book.
    prepare(0,3);g.restoreSecondProgress(0,0);g.party[1].p={0,9};
    auto& target=*g.addDead({0,6},0);target.hp=target.maxHp=1000;target.stun=20;
    for(int n=0;n<85;n++)tick({},{0,-1},n==0?2:-1);
    assert(target.hp<945); // Undertow pulsed multiple times; Elara's slot 2 is a freeze.
}
static void rewardsAndAid(){
    prepare();g.mana=9;g.second.mana=11;const V drop={0,7};
    g.castMana-=5;g.second.castMana-=5;
    g.party[0].p={0,12};g.party[1].p=drop;g.dropShards(drop,5);g.collectShards();
    assert(g.mana==9&&g.second.mana==16&&g.shardPileCount==1&&!g.shardPiles[0].secondMask);
    assert(g.castMana==g.maxMana-5&&g.second.castMana==g.second.maxMana);
    g.party[0].p=drop;g.collectShards();assert(g.mana==14&&g.second.mana==16&&!g.shardPileCount);
    assert(g.castMana==g.maxMana);
    g.party[1].p=g.arena().chest;g.second.mana=400;g.interact(1);
    assert(g.second.mana==0&&(g.second.learned&896)&&g.learned==7);
    g.party[0].p={0,8};g.party[1].p={0,9};g.wound(0,{},1000);
    assert(!g.over&&g.nearby(1)==12);g.second.buyDelay=0;tick({},{0,-1},-1,2);
    assert(g.party[0].hp>=65&&!g.over);
    g.invulnerable=g.second.invulnerable=0;g.wound(1,{},1000);g.wound(0,{},1000);assert(g.over);
}
static int roundRescues(int who){
    int count=0;
    for(int i=0;i<g.eventCount;i++){
        const auto& e=g.events[i];
        if(e.type==Rescue&&e.who==who&&e.slot==1)++count;
    }
    return count;
}
static void roundRecovery(){
    for(int who=0;who<2;who++)for(int fill=0;fill<2;fill++){
        prepare(0,3,fill);g.setSharedCamera(fill);
        auto& ally=g.party[who];auto& ps=g.player(who);
        g.restoreProgress(195,128,who);
        g.wound(who,{},1000);
        for(int i=0;i<920;i++)tick();
        assert(!g.over&&ally.hp==0); // Humans cannot use the CPU recovery timer.
        auto& enemy=*g.addDead({0,6},0);
        g.damage(enemy,1000,true,1-who);tick();
        assert(ps.characterLevel==2&&ally.hp==0&&!g.pause);
        const int otherXP=g.player(1-who).xp, otherShards=g.player(1-who).mana;
        assert(ps.xp==215&&ps.mana==0);
        g.pending=0;tick();
        assert(ally.hp==ally.maxHp&&!ally.returnTime&&ps.invulnerable>0&&roundRescues(who)==1);
        assert(ps.xp==215&&ps.learned==(128|15)&&ps.mana==0);
        assert(g.player(1-who).xp==otherXP&&g.player(1-who).mana==otherShards);
        tick();assert(!roundRescues(who));
        // A dragon can knock out a wizard after the wave clears.
        ps.invulnerable=0;g.wound(who,{},1000);assert(!ally.hp);
        g.pause=.01f;tick();
        assert(g.wave==2&&ally.hp==ally.maxHp&&roundRescues(who)==1&&ps.mana==0&&ps.xp==215);
    }
    prepare(0,3,true);
    g.wound(0,{},1000);g.wound(1,{},1000);g.pending=0;tick();
    assert(g.over&&!g.party[0].hp&&!g.party[1].hp);
    prepare(3);g.meadowStarted=true;
    g.party[1].p={meadowStart.x,meadowSafeLine-1};g.wound(1,{},1000);
    assert(!g.party[1].hp);g.pending=0;tick();
    assert(g.party[1].hp==g.party[1].maxHp&&roundRescues(1)==1);
    g.enterDungeon();g.wound(0,{},1000);assert(!g.party[0].hp);g.pending=0;tick();
    assert(g.party[0].hp==g.party[0].maxHp&&roundRescues(0)==1);
}
static void partnerInteractions(){
    for(int map=0;map<3;map++){
        prepare(map);g.opened=(1<<g.arena().roomCount)-1;g.rebuildMap();
        const int all=g.opened;
        for(int i=0;i<g.entryCount()-1;i++){
            const auto site=g.entry(i);
            g.party[1].p=g.entryPoint(site,1.5f,0);
            const V facing=site.inward*-1;
            assert(g.wardSite(1)==-1||g.wardSite(1)==i);
            for(int frame=0;frame<212;frame++)tick({},facing,-1,128);
            assert(g.entryWards[i].hp==1&&g.wardWork==0&&g.second.wardWork==0);
        }
        for(int room=0;room<g.arena().roomCount;room++){
            g.opened=all^(1<<room);g.rebuildMap();g.second.buyDelay=0;
            const auto& seal=g.arena().seals[room];const auto gap=seal.holes[0];
            const V center={gap.x,gap.z},normal=gap.vertical?V{1,0}:V{0,1};
            V stand=center+normal*1.45f;if(!g.accessible(stand))stand=center-normal*1.45f;
            g.party[1].p=stand;g.second.mana=seal.cost;g.mana=37;
            assert(g.nearby(1)==(room==5?13:room+1));tick({},(center-stand).unit(),-1,2);
            assert(g.opened==all&&g.second.mana==0&&g.mana==37);
        }
    }
}
static void story(){
    prepare(3);assert(g.partySize()==2&&g.inMeadowCamp(g.party[1].p));
    g.party[1].p={meadowStart.x,meadowSafeLine-1};tick();assert(g.meadowStarted);
    g.enterDungeon();assert(!g.meadowActive&&(g.party[0].p-g.party[1].p).length()<2);
    g.opened=31;g.rebuildMap();g.chapter=5;g.wave=6;g.pending=g.living=0;g.clueGiven=true;
    g.party[0].p={0,9};g.party[1].p=adventureBoss+V{0,-4};
    assert(g.playerInChapter());g.dragon.state=1;g.second.buyDelay=0;g.interact(1);
    assert(g.dialogue==1);g.advanceDialogue(true);g.dragonPhase(3,10);
    g.mirrorActive=2;g.second.target=MaxDead;g.second.gestureSlot=0;g.releaseCast(0,1);
    assert(g.reflections[0].active&&g.reflections[0].owner==1);
    g.mirrorActive=0;g.damageDragon(1e5,true,1);assert(g.duelPhase==1);
    g.advancePotion(7);assert(g.duelPhase==2);g.dragonPhase(3,10);g.damageDragon(1e5,true,1);
    assert(g.duelPhase==3);g.advanceEscape(8);assert(g.won);
}
int main(){
    verifyRoster();movement();verifyPartyRange();survivorRange();lockOn();combat();rewardsAndAid();roundRecovery();partnerInteractions();story();
    std::puts("Local co-op passed: mode rosters, independent movement/casting/progression, unrestricted Endless range and Adventure tether, personal loot, revives, dual Adventure and reflected spells.");
}
