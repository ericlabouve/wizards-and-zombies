// Included in the Unreal client and the independent relay test. Nightward's
// uncompressed input format is little-endian and has no struct padding.
struct FAstraWire {
    static unsigned Read16(const unsigned char* b){
        return unsigned(b[0])|(unsigned(b[1])<<8);
    }
    static unsigned Read32(const unsigned char* b){
        return Read16(b)|(Read16(b+2)<<16);
    }
    static int Signed(unsigned char x){return x>127?int(x)-256:int(x);}
    static unsigned char AxisByte(float v){
        return static_cast<unsigned char>(int(Night::clamp(v,-1.f,1.f)*127.f+(v<0?-.5f:.5f)));
    }
    static void Write(unsigned char* dst,unsigned sequence,Night::Simulation::PlayerInput input,bool third){
        const float r=std::atan2(input.facing.x,-input.facing.z);
        const unsigned angle=unsigned(int(r*(32768.f/3.14159265358979323846f)))&65535;
        const int flags=(input.flags&0xfdff)|(third?512:0);
        dst[0]=sequence&255; dst[1]=(sequence>>8)&255;
        dst[2]=AxisByte(input.move.x);dst[3]=AxisByte(input.move.z);
        dst[4]=angle&255;dst[5]=(angle>>8)&255;
        dst[6]=AxisByte(input.pitch);
        dst[7]=input.slot>=0&&input.slot<10?input.slot:255;
        dst[8]=flags&255;dst[9]=flags>>8;
    }
    // Only the relay can issue a marker, and only for its exact seat.
    // Keep ordinary Decode strict. Consume the marker before any chapter
    // interprets a slot as a local ability, a prompt or a counter input.
    static int MagicMask(const Night::Simulation& sim,const unsigned char* bytes,int size,unsigned expected){
        if(!sim.online||sim.localPlayers<2||sim.localPlayers>4||size!=4+10*sim.localPlayers||Read32(bytes)!=expected)return -1;
        int mask=0;
        for(int i=0;i<sim.localPlayers;i++){
            const int slot=Signed(bytes[11+10*i]);
            if(slot==10+Night::Simulation::FirstCreation+i)mask|=1<<i;
            else if(slot< -1||slot>9)return -1;
        }
        return mask;
    }
    // Only called with programs already validated by beginCreation and
    // creationStep. Invoke enforces the actual seat's level, mana and slots.
    static bool Summon(Night::Simulation& sim,int who,const Night::Simulation::Program& tape,int serial){
        if(!sim.online||who<0||who>=sim.localPlayers||tape.id!=Night::Simulation::FirstCreation+who||
            !tape.count||serial<=0||!sim.canInvoke(who))return false;
        sim.staging[who]=tape;
        sim.staging[who].art=serial;
        sim.invoke(who,tape.id);
        const bool success=sim.staging[who].id==0;
        sim.staging[who]={};
        if(!success)return false;
        sim.participate(who);
        sim.party[who].casting=.31f;
        return true;
    }
    static bool Decode(const Night::Simulation& sim,const unsigned char* bytes,int size,unsigned expected,
                       Night::Simulation::PlayerInput* commands,bool* third){
        if(!sim.online||sim.localPlayers<2||sim.localPlayers>4||size!=4+10*sim.localPlayers||Read32(bytes)!=expected)return false;
        for(int i=0;i<sim.localPlayers;i++){
            const unsigned char* p=bytes+4+i*10;
            if(Signed(p[7])< -1||Signed(p[7])>9)return false;
        }
        for(int i=0;i<sim.localPlayers;i++){
            const unsigned char* p=bytes+4+i*10;
            const int flags=int(Read16(p+8));
            const int angle=int(Read16(p+4));
            const float yaw=(angle>=32768?angle-65536:angle)*(3.14159265358979323846f/32768.f);
            commands[i]={{Signed(p[2])/127.f,Signed(p[3])/127.f},
                        {std::sin(yaw),-std::cos(yaw)},Signed(p[6])/127.f,Signed(p[7]),flags&0xfdff};
            third[i]=(flags&512)!=0;
        }
        return true;
    }
    static bool Apply(Night::Simulation& sim,const unsigned char* bytes,int size,unsigned expected){
        Night::Simulation::PlayerInput commands[4]{};
        bool third[4]{};
        if(!Decode(sim,bytes,size,expected,commands,third))return false;
        for(int i=0;i<sim.localPlayers;++i){
            auto& in=commands[i];
            // Acknowledge the exact cue that was visible when pressed. Never
            // interpret a delayed charge, dash or double press as a skip.
            if(sim.adventure&&sim.dialogue){
                const bool next=(in.flags&0xc000)==0xc000&&in.slot==sim.dialogue-1;
                in={{},sim.party[i].dir,0,-1,next?16:0};
            }else if(sim.adventure&&(in.flags&0xc000)==0xc000&&in.slot>=0)in={{},sim.party[i].dir,0,-1,0};
            sim.queueOnline(i,in,third[i]);
        }
        sim.stepOnline(1.f/30.f);
        return true;
    }
    // Hash quantized gameplay state, never addresses, padding or client cosmetics.
    static unsigned Check(const Night::Simulation& sim){
        unsigned h=2166136261u;
        auto count=[&](unsigned n){h=(h^n)*16777619u;};
        auto sample=[&](float n){count(unsigned(int(n*128)));};
        auto point=[&](Night::V v){sample(v.x);sample(v.z);};
        if(sim.adventure){
            count(sim.chapter);count(sim.dialogue);count(sim.duelPhase);count(sim.duelTurns);
            count(sim.meadowActive);count(sim.awaitingRoom);count(sim.clueGiven);
            sample(sim.mirrorWindup);sample(sim.mirrorActive);sample(sim.mirrorRest);
            sample(sim.escapeClock);sample(sim.potionElapsed);sample(sim.potionProgress);
            for(const auto& b:sim.reflections)if(b.active){
                point(b.p);point(b.to);count(b.owner);count(b.slot);sample(b.elapsed);
            }
        }
        count(sim.seed);count(sim.wave);count(sim.opened);count(sim.living);count(sim.pending);
        count(sim.crossing.depth);count(sim.crossing.destination);sample(sim.crossing.left);
        count(sim.crossing.revolutions);count(sim.dragon.state);count(sim.dragon.round);
        point(sim.dragon.p);sample(sim.dragon.hp);count(sim.orrery.serial);
        sample(sim.court.strain[0]);sample(sim.court.strain[1]);count(sim.court.brokenMask);sample(sim.court.posture);sample(sim.court.staggerLeft);
        // Keep Astra-only builds compatible on their original ground.
        if(sim.map<3){
            count(sim.map);sample(sim.dragon.elapsed);sample(sim.dragon.height);
            if(sim.map==1){
                count(sim.craterOpen);sample(sim.nextBoulder);
                for(const auto& rock:sim.boulders)if(rock.flight>0){
                    point(rock.target);sample(rock.age);sample(rock.flight);
                }
            }
            if(sim.map==2){
                count(sim.grovePhase);sample(sim.groveTime);
                for(const auto& tree:sim.trees){
                    point(tree.p);sample(tree.hp);sample(tree.windup);count(tree.hostile);
                }
            }
        }
        if(sim.nativeShore&&sim.dragon.round==4){
            point(sim.court.twin);sample(sim.court.moonHp);count(sim.court.moonOnly);count(sim.court.trackMask);
        }

        for(int i=0;i<sim.localPlayers;i++){
            const auto& p=sim.player(i);
            point(sim.party[i].p);sample(sim.party[i].hp);count(p.xp);count(p.mana);
            count(p.learned);sample(p.castMana);sample(p.jumpHeight);
            sample(p.parryRecovery);count(p.useHeld);count(p.evaded);point(p.dodgeFrom);count(p.dodges);sample(p.dodgeRecovery);sample(p.dodgeLeft);point(p.dodgeDir);
            sample(p.executeLeft);sample(p.riposte);sample(p.parryLeft);count(p.weakPoint);count(p.target);
            const auto& chain=p.counterChain;
            count(p.counterSerial);sample(chain.left);sample(chain.incoming);count(chain.source);count(chain.round);count(chain.moon);count(chain.done);count(chain.count);
            for(int direction:chain.pattern)count(direction);
            auto marks=[&](unsigned long long bits){count(unsigned(bits));count(unsigned(bits>>32));};
            marks(p.marks);marks(p.bufferedMarks);marks(p.shotMarks);count(p.autoLocked);
            sample(p.primaryCharge);sample(p.shotCharge);sample(p.bufferedCharge);sample(p.bufferLeft);
        }
        // A summon can outlive the input and move to a secondary slot.
        // Hash effect state as well as the ordinary wizard resource totals.
        for(int i=0;i<Night::Simulation::CastSlots;i++){
            const auto& call=sim.calls[i];
            if(call.code<Night::Simulation::FirstCreation)continue;
            const auto& cast=sim.creations[i];
            count(i);count(cast.owner);count(cast.member);count(cast.index);
            count(cast.program.art);count(cast.program.mana);count(cast.resurrected);
            point(call.position);point(call.dir);point(cast.target);
            sample(call.life);sample(call.attack);sample(cast.hp);
        }
        for(int i=0;i<sim.localPlayers;i++){
            sample(sim.reflectStrength[i]);sample(sim.rescueRest[i]);sample(sim.terrainReturnRest[i]);
            const auto& lost=sim.lostGuardians[i];
            if(lost.call.code){count(lost.runtime.program.art);sample(float(lost.runtime.remaining));}
        }
        for(const auto& enemy:sim.dead){
            if(enemy.pact){count(enemy.pact);count(enemy.pactOwner);sample(enemy.pactTime);sample(enemy.pactPower);}
            sample(enemy.hp);
            if(enemy.hp>0){point(enemy.p);sample(enemy.posture);sample(enemy.staggerLeft);count(enemy.type);count(enemy.entryPhase);
                sample(enemy.mind.swipeLeft);sample(enemy.casting);count(enemy.mind.victim);
                count(enemy.mind.combo);count(enemy.mind.followup);count(enemy.mind.alternate);}
        }
        return h;
    }
};
