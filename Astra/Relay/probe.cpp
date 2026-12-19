// A headless native seat. Each process drives its own Nightward simulation.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include "../../Source/Nightward/Simulation.h"
#include "wire.inl"
int main(int argc,char** argv){
    if(argc<6||argc>8)return 1;
    const int count=argc-4,seat=std::atoi(argv[1]),seed=std::atoi(argv[2]),frames=std::atoi(argv[3]);
    int heroes[4]={};
    for(int i=0;i<count;i++)heroes[i]=std::atoi(argv[4+i]);
    Night::Simulation game{};
    const char* selected=std::getenv("ASTRA_PROBE_GROUND");
    game.start(heroes[0],selected?std::atoi(selected):4,seed,true);
    game.configureOnline(count,heroes);
    for(int n=1;n<=frames;n++){
        unsigned char b[44]={};
        Night::V move={seat%2?.66f:-.66f,seat<2?.45f:-.45f};
        if(n>47)move=move*(-1);
        const bool holding=n>=10&&n<75;
        FAstraWire::Write(b,n,{move,{0,-1},0,holding?-1:n%2?0:-1,(n==15?1:0)|(holding?16:0)},seat%2);
        if(std::fwrite(b,1,10,stdout)!=10)return 2;
        std::fflush(stdout);
        const int size=4+count*10;
        if(std::fread(b,1,size,stdin)!=size_t(size))return 3;
        if(FAstraWire::Apply(game,b,size-1,n)||FAstraWire::Apply(game,b,size,n+1)||
            !FAstraWire::Apply(game,b,size,n))return 4;
        if(n==frames){
            const unsigned digest=FAstraWire::Check(game);
            std::fwrite(&digest,sizeof digest,1,stdout);
        }
    }
}
