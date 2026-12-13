#include "../Source/Nightward/Simulation.h"
#include <cassert>
#include <initializer_list>
#include <cstdio>
using namespace Night;
static Simulation game;
static int elapsed;
static void tick(V move={},bool use=false){
    auto& g=game;auto& player=g.party[0];V facing=player.dir;float nearest=1000;
    if(g.dragonTarget())facing=(g.dragon.p-player.p).unit();
    else for(const auto& enemy:g.dead)if(enemy.hp>0&&g.clear(player.p,enemy.p)){
        float dist=(enemy.p-player.p).length();
        if(dist<nearest){nearest=dist;facing=(enemy.p-player.p).unit();}
    }
    if(nearest==1000&&!g.dragonTarget()&&move.dot(move)>.1f)facing=move;
    // The slower primary damage curve leaves more time for mirror phases.
    // Stop casting during reflection. verifyMirror tests deliberate hits.
    const int slot=g.mirrorActive?-1:elapsed%97==0?1:elapsed%71==0?2:0;
    g.step(.025f,move,facing,-.08f,slot,false,use,false,true);++elapsed;
    for(int i=1;i<4;i++)assert(g.party[i].hp==0&&g.party[i].maxHp==0&&!g.party[i].casting);
    for(int i=0;i<g.eventCount;i++)assert(!(g.events[i].type==Rescue||(g.events[i].type==Beam&&g.events[i].who>0)));
    if(g.over){std::fprintf(stderr,"Wizard defeated at chapter %d, boss HP %.1f.\n",g.chapter,g.dragon.hp);assert(false);}
}
static void walkTo(V dest,float radius){
    for(int n=0;n<2600;n++){
        V p=game.party[0].p;if((dest-p).length()<radius)return;
        tick(game.pursue(p,dest));
    }
    std::fprintf(stderr,"Route failed to %.1f,%.1f from %.1f,%.1f\n",dest.x,dest.z,game.party[0].p.x,game.party[0].p.z);assert(false);
}
static void approachSeal(const Opening& gap){
    const V center={gap.x,gap.z},normal=gap.vertical?V{1.35f,0}:V{0,1.35f};
    const V first=center+normal,second=center-normal;
    const V goal=game.accessible(first)&&game.clear(first,first,.42f)?first:second;
    assert(game.accessible(goal)&&game.clear(goal,goal,.42f));
    walkTo(goal,.4f);
}
static void clearChamber(){
    for(int n=0;n<4200&&game.encounterLeft();n++){
        V closest=game.party[0].p;float d=1000;
        for(const auto& e:game.dead)if(e.hp>0&&(e.p-game.party[0].p).length()<d){
            closest=e.p;d=(e.p-game.party[0].p).length();
        }
        tick(d<1000&&d>5.5f?game.pursue(game.party[0].p,closest):V{});
    }
    assert(game.encounterLeft()==0);
}
static void verifyDuelAttacks(){
    for(int phase:{0,2})for(int kind=0;kind<3;kind++)for(bool miss:{false,true}){
        auto& g=game;g.startAdventure(0,30);g.enterDungeon();g.opened=31;g.rebuildMap();
        g.chapter=5;g.pending=g.living=0;g.dragon.p=adventureBoss;g.dragon.aim={0,-1};
        g.duelPhase=phase;g.dragon.breathLength=10;g.attackKind=kind;g.dragonPhase(4,.1f);g.duelHitMask=0;
        auto& wizard=g.party[0];
        wizard.p=g.dragon.p+(kind==0?(miss?V{4,-1}:V{0,-9}):(miss?V{0,-9}:V{0,-4}));
        wizard.shield=8;wizard.shieldTime=20;
        g.advanceDuel(.11f);assert(g.dragon.state==5);
        for(int n=0;n<90&&g.dragon.state==5;n++)g.advanceDuel(.02f);
        const float damage=(kind==0?31.f:24.f)*(phase==2?1.3f:1.f);
        assert(absVal(wizard.hp-(kind==2||miss?100:108-damage))<.001f);
        if(kind==2)assert(g.living==(phase==2?2:1));
        for(int i=1;i<4;i++)assert(!g.party[i].hp&&!g.party[i].shield);
    }
}
static void setupRival(int hero){
    auto& g=game;g.startAdventure(hero,37);g.enterDungeon();g.opened=31;g.rebuildMap();
    g.chapter=5;g.living=g.pending=0;g.clueGiven=true;g.dragon.p=adventureBoss;
    g.party[0].p=adventureBoss+V{0,-4};g.party[0].dir={0,1};
    g.wave=6;g.dragonPhase(3,15);g.target=MaxDead;g.mirrorRest=4;
}
static int activeReturns(){
    int n=0;for(const auto& shot:game.reflections)if(shot.active)++n;return n;
}
static void verifyMirror(){
    auto& g=game;
    setupRival(0);
    g.advanceMirror(3.9f);assert(!g.mirrorWindup&&!g.mirrorActive);
    g.advanceMirror(.2f);assert(g.mirrorWindup>=1.3f&&!g.mirrorActive);
    g.damageDragon(15,true);const float hp=g.dragon.hp;
    g.advanceMirror(1.36f);assert(!g.mirrorWindup&&g.mirrorActive>1);
    g.eventCount=0;g.gestureSlot=0;g.releaseCast(0);
    assert(activeReturns()==1&&g.dragon.hp==hp&&g.party[0].hp==100);
    const auto& e=g.events[g.eventCount-1];
    assert(e.type==MirrorReturn&&e.who==0&&e.slot==0&&e.size>=.85f);
    g.advanceMirror(.4f);
    const auto& shot=g.reflections[0];
    assert(shot.active&&shot.p.z!=shot.from.z&&shot.p.z!=shot.to.z);
    g.gestureSlot=1;g.releaseCast(0);
    assert(activeReturns()==1&&g.party[0].shield==65);
    g.advanceMirror(.5f);
    assert(!activeReturns()&&g.party[0].hp==100&&g.party[0].shield<65);
    for(int owner=1;owner<4;owner++){
        g.allyAI(owner,.1f);assert(!g.reflectSpell(owner,0,40));
        assert(!g.party[owner].hp&&!g.party[owner].casting);
    }
    g.advanceMirror(.9f);
    assert(!activeReturns()&&g.party[0].hp==100);
    assert(!g.mirrorActive&&g.mirrorRest>0);
    g.damageDragon(20,true);assert(g.dragon.hp<hp);
    g.advanceMirror(9);assert(g.mirrorWindup>0);
    setupRival(3);g.mirrorActive=5;g.party[0].hp=60;g.gestureSlot=0;g.releaseCast(0);
    assert(g.party[0].hp==60&&activeReturns()==1);
    g.invulnerable=.6f;g.advanceMirror(1);
    assert(g.party[0].hp==60);
    g.gestureSlot=3;g.releaseCast(0);assert(!g.dragon.hex&&activeReturns()==1);
    setupRival(2);g.mirrorActive=5;g.party[0].hp=40;
    for(int slot:{1,3,5}){g.gestureSlot=slot;g.releaseCast(0);}
    g.step(.025f,{},{0,1},0,-1,false,false,false,false);
    assert(!activeReturns()&&g.party[0].hp>80);
}
static void verifyPhases(){
    auto& g=game;
    for(bool skip:{false,true}){
        setupRival(0);const int mana=g.mana,xp=g.xp;
        const V offAxis=adventureBoss+V{2.8f,-4};
        assert(g.aim(offAxis,{0,1},0,true)==-1);
        const float firstHp=g.dragon.maxHp;
        g.damageDragon(firstHp,true);
        assert(g.duelPhase==1&&g.dialogue==5&&!g.dragonTarget()&&!g.won);
        const V start=g.party[0].p;
        g.step(1.2f,{1,0},{1,0},0,0,true,true,false,true);
        assert(g.potionProgress>0&&g.dialogue==5&&(g.party[0].p-start).length()==0);
        g.damageDragon(10000,true);
        assert(!g.won&&g.dragon.hp==0&&g.xp==xp&&g.mana==mana);
        if(skip)g.advanceDialogue(true);
        else{
            g.advanceDialogue(false);assert(g.dialogue==6);
            g.step(2.5f,{},{},0,-1,false,false,false,false);assert(g.dialogue==7);
            g.advanceDialogue(false);
        }
        assert(g.duelPhase==2&&g.dragon.maxHp>firstHp&&g.dragon.hp==g.dragon.maxHp);
        assert(!g.dialogue&&!g.won&&g.rivalScale()==2);
        g.dragonPhase(3,1);assert(g.aim(offAxis,{0,1},0,true)==MaxDead);
        g.damageDragon(10000,true);assert(!g.won&&g.mana==mana+650);
        assert(g.dialogue==8&&g.duelPhase==3&&!g.dragonTarget());
        const V path=g.escapeGate-g.escapeStart;assert(path.length()>3);
        assert(g.clear(g.escapeStart,g.escapeGate,.27f));
        if(skip)g.advanceDialogue(true);
        else{
            g.step(1,{1,1},{1,0},0,0,true,true,false,true);
            assert(g.dialogue==8&&(g.dragon.p-g.escapeStart).length()==0);
            g.advanceDialogue();assert(g.dialogue==9);
            g.step(1,{},{},0,-1,false,false,false,false);
            assert((g.dragon.p-g.escapeStart).dot(path)>0&&(g.dragon.p-g.escapeGate).dot(path)<0);
            g.advanceDialogue();assert(g.dialogue==10&&(g.dragon.p-g.escapeGate).dot(path)>0);
            g.advanceEscape(3);
        }
        assert(g.won&&g.dragon.state==8&&!g.dialogue);
        int victories=0;for(int i=0;i<g.eventCount;i++)if(g.events[i].type==AdventureVictory)++victories;
        assert(victories==1);g.step(.3f,{},{},0,-1,false,false,false,false);assert(g.eventCount==0);
        g.damageDragon(10000,true);assert(g.mana==mana+650);
    }
}
static void verifyMeadowWards(){
    auto& g=game;g.startAdventure(0,91);
    const V gate={-11,0};
    assert(g.clear(meadowStart,{-13,9},.41f));
    for(V sign:meadowSigns)assert(!g.clear(sign,sign,.41f));
    assert(!g.clear(gate+V{0,1.3f},gate-V{0,1.3f},.41f));
    g.party[0].p=gate+V{0,1.5f};g.mana=1000;
    assert(g.nearby()==1);
    g.interact();assert(g.meadowStage==0&&g.mana==1000);
    g.step(.025f,{},{0,-1},0,-1,false,false,false,false);
    g.interact();assert(!g.opened&&g.mana==1000);
    g.party[0].p={-13,12.4f};
    for(int i=0;i<2;i++)g.addDead({-13+i*.6f,11.48f},0);
    for(auto& e:g.dead)if(e.hp>0){e.mind.victim=0;e.mind.check=5;e.mind.grudge=2;}
    for(int i=0;i<400;i++){
        g.step(.025f,{},{0,-1},0,-1,false,false,false,false);
        for(const auto& e:g.dead)if(e.hp>0){
            assert(!g.inMeadowCamp(e.p)&&e.mind.victim<0);
            assert(e.p.x>=0||e.p.z<=meadowSafeLine-.5f);
        }
    }
    assert(g.party[0].hp==100);
    g.clearDuelThreats();g.meadowStarted=true;g.party[0].p=gate+V{0,1.5f};g.mana=69;
    g.interact();assert(!g.opened&&g.mana==69);
    g.mana=70;g.interact();assert(g.opened==1&&!g.mana&&!g.meadowStarted);
    assert(g.clear(gate+V{0,1.3f},gate-V{0,1.3f},.41f));
    for(int i=0;i<160;i++)g.step(.025f,{},{0,-1},0,-1,false,false,false,false);
    assert(!g.living&&!g.meadowStarted&&g.encounterLeft()==3);
}
static void crossMeadow(){
    auto& g=game;
    assert(g.partySize()==1&&g.meadowActive&&g.opened==0&&g.meadowStage==0);
    assert((g.party[0].p-meadowStart).length()==0&&g.inMeadowCamp(g.party[0].p));
    for(int i=0;i<360;i++)g.step(.025f,{},{0,-1},0,-1,false,false,false,false);
    assert(!g.living&&!g.meadowStarted&&g.party[0].hp==100);
    g.wound(0,meadowStart,20);assert(g.party[0].hp==100);
    walkTo({-12,9},.7f);
    for(int stage=0;stage<=3;stage++){
        if(stage)walkTo(meadowSpawns[stage][0],1);
        assert(g.meadowStarted);
        clearChamber();
        if(stage==3)break;
        const auto gate=g.arena().seals[stage];
        const auto gap=gate.holes[0];
        approachSeal(gap);assert(g.nearby()==stage+1);
        const int balance=g.mana;
        assert(balance>=gate.cost);
        tick({},true);
        assert(g.meadowStage==stage+1&&g.meadowOpened==((1<<(stage+1))-1));
        assert(g.mana==balance-gate.cost);
    }
    walkTo(meadowEntrance,1.8f);assert(g.nearby()==11);
    const int xp=g.xp,kills=g.kills,currency=g.mana,learned=g.learned,level=g.characterLevel;
    const float health=g.party[0].hp,mana=g.castMana;
    g.interact();
    assert(!g.meadowActive&&g.meadowOpened==7&&g.opened==0&&g.chapter==0);
    assert(g.xp==xp&&g.kills==kills&&g.mana==currency&&g.learned==learned&&g.characterLevel==level);
    assert(g.party[0].hp==health&&g.castMana==mana);
    assert((g.party[0].p-V{0,9}).length()==0&&g.events[g.eventCount-1].type==DungeonEntered);
}
int main(){
    verifyMeadowWards();verifyDuelAttacks();verifyMirror();verifyPhases();
    for(int h=0;h<4;h++){
        elapsed=0;auto& g=game;g.startAdventure(h,1361+h);
        assert(g.adventure&&g.map==3&&!g.over&&!g.won&&g.chapter==0);
        crossMeadow();
        for(int room=0;room<5;room++){
            auto& door=g.arena().seals[room].holes[0];
            clearChamber();approachSeal(door);
            assert(g.nearby()==room+1);tick({},true);
            assert(g.chapter==room+1&&g.opened==((1<<(room+1))-1));
            walkTo(adventureSpawns[room+1][0],1.0f);
        }
        clearChamber();walkTo(g.dragon.p,3.8f);tick({},true);
        assert(g.dialogue==1&&g.dragon.state==1);
        float age=g.age;V old=g.party[0].p;tick({1,0});assert(age==g.age&&(old-g.party[0].p).length()==0);
        if(h%2)g.advanceDialogue(true);
        else{for(int line=2;line<=4;line++){g.advanceDialogue();assert(g.dialogue==line);}g.advanceDialogue();}
        assert(!g.dialogue&&g.dragon.state==2);
        for(int n=0;n<5400&&!g.won;n++){
            V offset=g.party[0].p-g.dragon.p;const float d=offset.length();
            V side={-offset.z,offset.x};V move={};
            if(g.dragon.state==4||g.dragon.state==5)move=g.attackKind==1?offset.unit():side.unit();
            else if(d>7)move=offset.unit()*-1;
            tick(move);
        }
        assert(g.won&&g.dragon.hp==0&&g.living==0&&!g.over&&g.opened==31);
        int mana=g.mana;tick();assert(g.won&&g.mana==mana);
        std::printf("Solo hero %d finished the meadow, all six rooms, conversation and duel in %.1f simulation seconds.\n",h,elapsed*.025);
        g.start(h,1,64);assert(!g.adventure&&!g.won&&!g.dialogue&&g.wave==1);
    }
}
