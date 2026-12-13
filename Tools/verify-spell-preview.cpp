#include "../Source/Nightward/VigilSpellPreview.h"
#include <cassert>
#include <cstdio>
#include <initializer_list>

static void checkFields(){
    struct Trial{int hero,slot,pulses;};
    constexpr Trial fields[]={{0,4,12},{0,8,7},{0,9,5},{1,8,10},{2,3,14},{2,8,100},{2,9,5},{3,2,5},{3,8,16}};
    for(int fps : {30,60,90,120})for(const Trial& f:fields){
        Night::SpellPreview trial;
        trial.prepare(f.hero,f.slot,true);
        auto& scene=trial.scene;
        // Allow the full bombardment even after the normal pack would fall.
        for(auto& e:scene.dead)if(e.hp>0)e.hp=e.maxHp=10000;
        int pulses=0,shots=0,releaseAt=-1;
        Night::V planting{},lastHit{};
        for(int step=0;step<fps*(f.hero==2&&f.slot==8?25:10);++step){
            scene.step(1.f/fps,{},{0,-1},-.12f,step?-1:f.slot,false,false,false,false);
            for(int i=0;i<scene.eventCount;i++){
                const auto& e=scene.events[i];
                if(e.type==Night::Mark){planting=e.a;releaseAt=step;}
                if(e.type==Night::SeedShot){
                    assert((e.a-planting).length()<.001f);
                    assert((e.b-scene.dead[0].p).length()<.001f || shots>0);
                    assert(releaseAt>=0);
                    assert(Night::absVal(float(step-releaseAt+1)/fps-(.8f+.2f*shots))<=1.01f/fps);
                    lastHit=e.b;
                    ++shots;
                }
                if(e.type==Night::Pulse){
                    ++pulses;
                    if(shots)assert((e.a-lastHit).length()<.001f);
                }
            }
            // Move the first zombie away so a closer one is acquired.
            if(shots==1&&pulses==1)scene.dead[0].p={0,-20};
            if(shots==2)assert(lastHit.z>0);
        }
        assert(pulses==f.pulses);
        if(scene.spell(f.slot).kind==Night::sentry){
            assert(shots==100&&!scene.activeSentry(0));
            assert(scene.dead[0].hp==scene.dead[0].maxHp-30);
            assert(scene.dead[2].hp<scene.dead[2].maxHp);
        }
        assert(scene.xp==0&&!scene.over);
    }
}

// Exercise a full reserve with a blocked opening, long sight line, idle
// wave break and a nearer hidden zombie. Use the same cast path as play.
static void checkSentrySight(){
    Night::SpellPreview trial;
    trial.prepare(2,8,false);
    auto& s=trial.scene;
    s.activeMap.count=0;
    for(auto& e:s.dead)e={};
    s.living=0;
    auto advance=[&](int frames){
        for(int i=0;i<frames;i++)s.step(1.f/60,{},{0,-1},-.12f,-1,false,false,false,false);
    };
    s.cast(8,-.12f);
    advance(60*35);
    assert(s.sentryAmmo(0)==100);
    const auto origin=s.activeSentry(0)->p;
    auto& hidden=*s.addDead(origin+Night::V{0,-5},0);
    auto& distant=*s.addDead(origin+Night::V{0,-24},0);
    distant.hp=distant.maxHp=5000;
    auto& wall=s.activeMap.walls[0];
    wall={origin.x,origin.z-3,6,.8f,4};
    s.activeMap.count=1;
    advance(60*25);
    assert(s.sentryAmmo(0)==100&&distant.hp==5000&&hidden.hp==hidden.maxHp);
    const float mana=s.castMana;
    s.cast(8,-.12f);
    assert(!s.windup&&s.castMana==mana);
    // A far visible enemy takes priority over the closer one behind cover.
    distant.p=origin+Night::V{-20,-2};
    advance(60);
    assert(s.sentryAmmo(0)==95&&hidden.hp==hidden.maxHp);
    distant.p=origin+Night::V{0,-24};
    advance(60*30);
    assert(s.sentryAmmo(0)==95);
    s.activeMap.count=0;
    advance(60);
    assert(hidden.hp==0&&s.sentryAmmo(0)==90);
    advance(60*22);
    assert(s.sentryAmmo(0)==0&&!s.activeSentry(0));
    assert(distant.hp==5000-97*30);
    s.cast(8,-.12f);
    advance(40);
    assert(s.sentryAmmo(0)==100);
    s.beginPotion();
    assert(s.sentryAmmo(0)==100);
    s.clearDuelThreats();
    assert(!s.activeSentry(0));
}

static void checkSentryGates(){
    for(int map=0;map<3;map++)for(int room=0;room<Night::arenas[map].roomCount;room++){
        Night::Simulation s{};
        s.start(2,map,312);
        for(auto& e:s.dead)e={};
        s.living=0;
        const auto gap=s.arena().seals[room].holes[0];
        const Night::V center{gap.x,gap.z};
        const Night::V across=gap.vertical?Night::V{1,0}:Night::V{0,1};
        auto& z=s.zones[0];
        z={center-across,1,0,8,0,{},0,100};
        auto& e=*s.addDead(center+across,0);
        s.tickSentry(z,s.spell(8),.01f);
        assert(z.pods==100);
        s.opened=(1<<s.arena().roomCount)-1;
        s.rebuildMap();
        z.tick=0;
        s.tickSentry(z,s.spell(8),.01f);
        assert(z.pods==99&&(z.impact-e.p).length()<.001f);
    }
}

int main(){
    checkSentrySight();
    checkSentryGates();
    checkFields();
    Night::SpellPreview preview;
    for(int wizard=0;wizard<4;wizard++){
        preview.prepare(wizard,0,false);
        preview.advance(1.f/60);
        assert(!preview.scene.castStage());
        for(int slot=0;slot<10;slot++)for(int first=0;first<2;first++){
            preview.firstPerson=first;
            preview.prepare(wizard,slot,true);
            auto& scene=preview.scene;
            int gather=0,release=0,shown=0,falls=0,resets=0;
            for(int i=0;i<660;i++){
                bool restored=preview.resetting;
                preview.advance(1.f/60);
                assert(scene.partySize()==1&&scene.party[0].type==wizard&&scene.gestureSlot==slot);
                assert(scene.wave==1&&!scene.over&&scene.xp==0&&scene.pause==0);
                resets+=!restored&&preview.resetting;
                assert(scene.shardPileCount==0&&scene.living+scene.kills==5);
                assert(preview.hitCount>=preview.killCount&&preview.hitCount<=5);
                if(!i)assert(scene.target==0&&scene.castStage()==1);
                for(int n=0;n<scene.eventCount;n++){
                    const auto& event=scene.events[n];
                    gather+=event.type==Night::Gather;
                    falls+=event.type==Night::Fall;
                    release+=event.type==Night::Release;
                    shown+=event.type==Night::Beam||event.type==Night::Mark||event.type==Night::Pulse;
                }
            }
            assert(gather==1&&release==1&&shown>0&&!scene.castStage());
            assert(preview.firstPerson==bool(first));
            assert(scene.living==5&&!preview.resetting&&scene.kills==0);
            for(int j=0;j<5;j++)assert(scene.dead[j].hp==scene.dead[j].maxHp);
            assert(falls==preview.killCount&&resets==(preview.hitCount?1:0));
            if(wizard==0&&slot==0)assert(preview.hitCount==1&&falls==0);
            if(wizard==0&&slot==3)assert(preview.hitCount==4&&falls==4);
            if(wizard==2&&slot==8)assert(preview.hitCount==5&&falls==5);
        }
    }
    preview.prepare(3,9,true);preview.advance(.01f);
    preview.prepare(0,0,true);preview.advance(.01f);
    assert(preview.scene.castStage()==1&&preview.scene.gestureSlot==0);
    puts("Spellbook preview passed for four wizards, forty spells, both perspectives and interrupted replay.");
}
