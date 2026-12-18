// The tide carried each of the seven witnesses to the shore of their
// pearl. The two intermissions before the final guardian call them back.
void Witnesses(){
    constexpr V Site[]={{15,-34},{-35,-4},{34,14},{-26,-33},{35,-14},{7,35},{-6,-34}};
    const bool clock=G.dragon.round==6;
    const int phase=clock?2:G.crossing.landingWave?G.wave-G.crossing.landingWave:0;
    const float salute=clock?(G.dragon.state==2?G.dragon.phase:1):0;
    const float sink=clock&&G.dragon.state==7?G.dragon.phase:0;
    for(int i=0;i<7;i++){
        V point=Site[i];
        const bool found=G.nacre.mask&(1<<i);
        const bool called=phase>=(i==1||i==2||i==6?1:2);
        const float nearby=1-FMath::SmoothStep(3.f,14.f,(Sim::Pearls[i]-G.party[Seat].p).length());
        const float lift=(called?1.f:found?.39f:.25f+nearby*.50f)*(1-sink);
        float s=5.4f+.44f*(i%3);
        float angle=Yaw(G.party[Seat].p-point)+4*FMath::Sin(i+.7f*Time);
        FRotator turn(0,angle,0);
        FVector feet=Pos(point,-1.f-(1-lift)*s*1.17f+.15f*FMath::Sin(i+.82f*Time));
        for(auto piece:{"LVeil","LHood","LHollow","LCollar"})Put(piece,feet,turn,FVector(s));
        auto p=[&](double x,double y,double z){return feet+turn.RotateVector(FVector(x,y,z)*s);};
        Put("LStaff",p(.34,.78,1+.54*salute),turn,FVector(s));
        Put(found?"LD0":"LD5",p(.34,.78,2+.54*salute),turn,FVector(.069,.069,.135)*s);
        Put("LD5",p(.524,0,1.68),turn,FVector(.014,.019,.048)*s);
    }
}
