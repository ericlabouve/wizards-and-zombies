#pragma once
#include "Simulation.h"

namespace Night {
// A disposable, one-player scene. Its training targets have no attacks or
// pursuit and the normal release/area logic still reacts to real spell hits.
struct SpellPreview {
    Simulation scene{};
    int slot=0;
    bool firstPerson=false;
    bool pendingCast=false,custom=false;
    int hitCount=0,killCount=0;
    bool resetting=false;
    float restoreIn=0,restoredFor=0;
    unsigned hitMask=0;
    static void setup(Simulation& scene,int hero){
        const float age=scene.age;
        scene.start(hero,0,312);
        scene.configureParty(1,false,0,false);
        scene.age=age;
        scene.training=true;
        scene.learned=1023;
        scene.party[0].p={0,8};
        scene.living=scene.pending=scene.eventCount=0;
        // The front walker is the aim point. A spread rear rank makes
        // narrow pierces and small blasts distinct from full-room attacks.
        for(auto& enemy:scene.dead)enemy={};
        constexpr V marks[]={{0,3.6f},{-2.24f,2.1f},{2.24f,2.1f},{-1.18f,.5f},{1.f,.35f}};
        for(V mark:marks){
            auto& target=*scene.addDead(mark,0);
            target.speed=0;target.attack=3600;
            target.dir=(scene.party[0].p-mark).unit();
        }
    }
    void prepare(int hero,int index,bool play){
        setup(scene,hero);
        custom=index<0;
        slot=custom?0:index;pendingCast=play&&!custom;
        hitMask=0;hitCount=killCount=0;
        resetting=false;restoreIn=restoredFor=0;
    }
    void advance(float dt){
        scene.alertHandsFor=2;
        scene.step(dt,{},{0,-1},-.12f,pendingCast?slot:-1,false,false,false,false);
        pendingCast=false;
        restoredFor=decay(restoredFor,dt);
        resetting=restoredFor>0;
        if(restoreIn>0 && (restoreIn-=dt)<=0){
            setup(scene,scene.party[0].type);
            scene.gestureSlot=slot;custom=false;
            restoredFor=.5f;resetting=true;
            return; // Keep the final tally visible until the next cast.
        }
        // A generated spell can keep attacking for its entire authored life.
        if(custom&&!scene.calls[0].code&&!restoreIn&&!resetting&&(hitCount||killCount))restoreIn=1.7f;
        for(int i=0;i<scene.eventCount;++i)if(scene.events[i].type==Release){
            const auto& s=scene.spell(slot);
            const bool field=s.kind==storm||s.kind==vortex;
            if(s.kind==sentry)restoreIn=SentryDelay+SentryCapacity*SentryInterval+2;
            else if(s.kind!=ward&&s.kind!=haste&&s.kind!=heal&&s.kind!=sanctuary)
                restoreIn=field?high(3.f,s.duration+.65f):s.kind==freeze?high(3.f,s.duration):3.f;
        }
        for(int i=0;i<5;++i){
            const auto& z=scene.dead[i];
            if(!(hitMask&(1u<<i))&&(z.hp<z.maxHp||z.stun>0||z.hex>0)){
                hitMask|=1u<<i;++hitCount;
            }
        }
        if(scene.kills>killCount){
            killCount=scene.kills;
            if(!custom&&scene.spell(slot).kind!=sentry)restoreIn=high(restoreIn,1.65f);
            // Avoid staring at an idle summon after the last pod clears the room.
            if(!scene.living&&scene.spell(slot).kind==sentry)restoreIn=1.85f;
        }
    }
};
}
