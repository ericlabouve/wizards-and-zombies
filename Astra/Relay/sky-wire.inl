// The flight controls use the same fixed-size command as the ground game.
// An explicit stage tag keeps delayed skip taps out of the next cutscene.
struct FSkyWire {
    using SkyGame=Night::Stormflight;
    using Command=Night::Simulation::PlayerInput;
    static Command Encode(const SkyGame& flight,const SkyGame::Input& in,int equipped,bool skip){
        const int flags=128|(in.drift?8:0)|(in.cast?4:0)|(in.guard?16:0)|(in.special?64:0)|(skip?1:0);
        return {{in.x,in.y},{0,-1},(int(flight.stage)+1)/127.f,equipped,flags};
    }
    static bool Decode(SkyGame& flight,const Command* in,SkyGame::Input* controls){
        bool skip=false;
        for(int i=0;i<flight.count;++i){
            const int flags=in[i].flags;
            auto& p=flight.players[i];
            if(!(flags&128)||int(in[i].pitch*127.f+.5f)!=int(flight.stage)+1)continue;
            if(in[i].slot>=2&&p.knows(in[i].slot))p.equipped=in[i].slot;
            skip|=(flags&1)!=0;
            controls[i]={in[i].move.x,in[i].move.z,bool(flags&8),bool(flags&4),bool(flags&16),bool(flags&64),-1};
        }
        return skip;
    }
    static unsigned Check(const SkyGame& flight){
        unsigned hash=2166136261u;
        auto put=[&](unsigned v){hash=(hash^v)*16777619u;};
        auto val=[&](float f){put(unsigned(int(std::round(f*1024))));};
        put(flight.stage);put(flight.count);val(flight.age);val(flight.time);val(flight.distance);val(flight.gap);
        const auto& b=flight.target;
        val(b.hp);val(b.slow);val(b.penalty);val(b.amp);val(b.hex);
        for(int i=0;i<flight.count;i++){
            const auto& p=flight.players[i];
            put(p.wizard);put(p.equipped);put(p.impactIndex);put(p.learned);
            val(p.hp);val(p.mana);val(p.x);val(p.y);val(p.vx);val(p.vy);val(p.speed);
            val(p.turbo);val(p.guard);val(p.shield);val(p.drift);val(p.slow);put(p.sentry.ammo);
            for(float remaining:p.cooldown)val(remaining);
        }
        auto objects=[&](const auto& list){
            for(const auto& item:list){
                put(item.active);
                if(!item.active)continue;
                put(item.player);put(item.slot);val(item.x);val(item.y);val(item.d);
                val(item.aimX);val(item.aimY);val(item.warning);val(item.r);
            }
        };
        objects(flight.bolts);objects(flight.shots);objects(flight.clouds);
        return hash;
    }
};
