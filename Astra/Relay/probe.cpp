// A headless native seat. Each process drives its own Nightward simulation.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include "../../Source/Nightward/Simulation.h"
#include "../../Source/Nightward/Stormflight.h"
#include "../Source/Astral/LastDrawSimulation.inl"
#include "wire.inl"
#include "sky-wire.inl"
int main(int argc,char** argv){
    if(argc<6||argc>8)return 1;
    const int count=argc-4,seat=std::atoi(argv[1]),seed=std::atoi(argv[2]),frames=std::atoi(argv[3]);
    int heroes[4]={};
    for(int i=0;i<count;i++)heroes[i]=std::atoi(argv[4+i]);
    Night::Simulation game{};
    const char* selected=std::getenv("ASTRA_PROBE_GROUND");
    game.start(heroes[0],selected?std::atoi(selected):4,seed,true);
    game.configureOnline(count,heroes);
    // A seat may not spend a peer's mana, exceed its own level, or use
    // a marker assigned to another wizard.
    {
        unsigned char fake[44]={1};
        fake[11]=10+Night::Simulation::FirstCreation+1;
        if(FAstraWire::MagicMask(game,fake,4+10*count,1)!=-1)return 12;
        if(!game.beginCreation(1,Night::Simulation::FirstCreation+1,5,0,0,20,1)||
            !game.creationStep(1,Night::Simulation::CreationStep::Guard,1,10,2,0))return 13;
        const auto tier=game.staging[1];
        const auto before=game.player(1).castMana;
        if(FAstraWire::Summon(game,0,tier,1)||FAstraWire::Summon(game,1,tier,1)||
            game.player(1).castMana!=before||game.calls[1].code)return 14;
        game.staging[1]={};
    }
    const auto* choice=std::getenv("ASTRA_PROBE_CHAPTER");
    const int chapter=game.adventure&&choice?std::atoi(choice):1;
    Night::Stormflight flight{};
    FLastDraw bout{};
    if(chapter>1){
        for(int i=0;i<count;i++)game.restoreProgress(Night::totalXPForLevel(chapter),0,i);
        if(chapter==2)flight.start(count,false,&game);
        else bout.start(chapter==4,seed,game.party[0].maxHp,game.player(0).maxMana,Night::primaryAttackAtLevel(chapter),count);
    }
    for(int n=1;n<=frames;n++){
        unsigned char b[44]={};
        Night::V move={seat%2?.66f:-.66f,seat<2?.45f:-.45f};
        if(n>47)move=move*(-1);
        const bool holding=n>=10&&n<75;
        Night::Simulation::PlayerInput in{move,{0,-1},0,holding?-1:n%2?0:-1,(n==15?1:0)|(holding?16:0)};
        if(chapter==2)in=FSkyWire::Encode(flight,{move.x,move.z,holding,n%2!=0,n==89,n==100},2,n==5);
        if(chapter>=3){
            FLastDraw::Command c{};c.move=move;c.aim={0,-1};
            c.skip=n%12==5;c.hold=holding;c.press=n%20==0;
            in=FLastDraw::encode(c);
        }
        FAstraWire::Write(b,n,in,seat%2);
        if(std::fwrite(b,1,10,stdout)!=10)return 2;
        std::fflush(stdout);
        const int size=4+count*10;
        if(std::fread(b,1,size,stdin)!=size_t(size))return 3;
        const int mask=FAstraWire::MagicMask(game,b,size,n);
        if(mask<0)return 6;
        for(int i=0;i<count;i++)if(mask&(1<<i)){
            // The test harness streams the relay's numeric projection after
            // each marked frame. UE reads those values from the text queue.
            int serial,hp,mana,members,steps;
            float duration;
            if(std::scanf("%d%d%d%d%d%f",&serial,&hp,&mana,&members,&steps,&duration)!=6||
               !game.beginCreation(i,Night::Simulation::FirstCreation+i,duration,0,hp,mana,members))return 7;
            for(int j=0;j<steps;j++){
                int op;
                float seconds,strength,radius,impact;
                if(std::scanf("%d%f%f%f%f",&op,&seconds,&strength,&radius,&impact)!=5||
                   !game.creationStep(i,op,seconds,strength,radius,impact))return 8;
            }
            if(std::getchar()!='\n')return 9;
            const auto program=game.staging[i];
            const float before=game.player(i).castMana;
            if(!FAstraWire::Summon(game,i,program,serial)||game.creations[i].owner!=i||
                game.creations[i].program.art!=serial||game.player(i).castMana!=before-mana||
                game.party[i].casting<=0)return 10;
            if(serial==2&&(game.calls[4].code!=program.id||game.creations[4].program.art!=1))return 11;
            b[11+i*10]=255;
        }
        Night::Simulation::PlayerInput commands[4]{};
        bool views[4]{};
        if(FAstraWire::Decode(game,b,size-1,n,commands,views)||FAstraWire::Decode(game,b,size,n+1,commands,views)||
            !FAstraWire::Decode(game,b,size,n,commands,views))return 4;
        if(chapter==2){
            Night::Stormflight::Input controls[4]{};
            const bool skip=FSkyWire::Decode(flight,commands,controls);
            flight.step(1.f/30,controls,skip);
        }else if(chapter>=3){
            FLastDraw::Command cmd[4]{};
            for(int i=0;i<count;i++)cmd[i]=FLastDraw::decode(commands[i]);
            bout.advance(1.f/30,cmd,[](auto){});
        }else if(!FAstraWire::Apply(game,b,size,n))return 4;
        if(n==frames){
            if(chapter==2&&(!flight.flying()||flight.distance<30))return 5;
            const unsigned digest=chapter==2?FSkyWire::Check(flight):chapter>=3?bout.digest():FAstraWire::Check(game);
            std::fwrite(&digest,sizeof digest,1,stdout);
        }
    }
}
