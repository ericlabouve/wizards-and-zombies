// Gold afternoon in Aster's past. The same clock, oak and leaf-covered floor
// return at night, once the players emerge on the other side of the smoke.
void StarlingCourt(bool present){
    if(Solstice.Ready)SolsticeSky(!present);else ReliquarySky(present?2:0);
    Put("RSummit",FVector::ZeroVector);
    Put("RCollegeCourt",FVector::ZeroVector);
    const auto college=Pos({0,-11.43f});
    Put("RCollege",college);
    Put("RCupola",college);
    for(int i:{-1,1}){
        if(Glade.Ready&&Solstice.Ready){
            GladeTree(Pos({i*7.31f,-7.47f}),i*124,FVector(.59,.59,.67),0,true);
            GladeTree(Pos({i*10.f,-2.44f}),i*70,FVector(.71,.71,.75),1,false);
        }else{
            Put("ROak",Pos({i*7.31f,-7.47f}),FRotator(0,i*124,0));
            Put("RAutumn",Pos({i*10.f,-2.44f}),FRotator(0,i*70,0),FVector(1.26));
        }
        Put("RHedge",Pos({i*4.51f,-8.99f}),FRotator(0,3*i,0),FVector(1,1.67,.49));
        Put("RHedge",Pos({i*9.23f,-4.23f}),FRotator(0,72*i,0),FVector(1,2.2,.68));
        if(present)ReliquaryFlame({i*2.55f,-6.93f},.93f);
    }
    if(Glade.Ready&&Solstice.Ready)GladeTree(Pos({-3.27f,-6.58f}),63,FVector(.58,.58,.64),0,true);
    else Put("RAutumn",Pos({-3.09f,-6.38f}),FRotator(0,63,0),FVector(.83,.82,1.17));
    for(int i=0;i<(Fast?16:36);i++){
        const float s=Time*(ReduceMotion?.41f:1.f);
        const float a=FMath::Fmod(.106f*s+.618f*i,1.f),phase=a*8+i;
        const V p={-3.22f+FMath::Sin(i*3.21f)*2.73f+a*3.54f+.57f*FMath::Sin(phase),
                   -5.f+FMath::Cos(i*2.45f)*2.03f+a*1.21f};
        Emit("RRowanLeaf",Pos(p,5.36f*(1-a)+.057f),Rotary(42*FMath::Cos(phase),a*470+151*i,a*650),.81f);
    }
}
void StarlingMemory(float t){
    using D=FLastDraw;
    StarlingCourt(false);
    Put("RLectern",Pos({.22f,-2.99f}));
    if(Bout.stage==D::College){
        const auto find=FSmokeMotion::discovery(t);
        DrawAster(find.pos,find.dir,1,find.step,0,0,0,0,1);
        return;
    }
    if(Bout.stage==D::Spark){
        DrawAster({0,-3.4f},{0,1},1,0,.11f*FMath::SmoothStep(1.57f,2.66f,t),0,0,0,1);
        return;
    }
    const int id=int(Bout.stage)-D::Comets;
    const float open=FMath::SmoothStep(.04f,.86f,t);
    const float spin=ReduceMotion?.51f*t:t;
    const float close=FMath::SmoothStep(Bout.duration()-.48f,Bout.duration(),t);
    const float size=open*(1-close);
    DrawAster({0,-3.4f},{.72f,.71f},1,0,.48f+.28f*open,0,0,0,1);
    const auto at=Pos({1.9f,-2.98f},1.57f+.14f*FMath::Sin(2*t));
    DrawVision(id,at,spin,size*.84f);
    if(id==0){
        // Seven independent meteorites cast interleaved wakes into the crown.
        for(int j=0;j<7;j++){
            const auto frame=Rotary(18,53*spin)*Rotary(0,300*spin+j*51.43f);
            const auto core=at+frame.RotateVector(FVector(.84,0,0))*size;
            Emit("RCometCore",core,frame*Rotary(0,0,90),size);
            for(int k=0;k<=18;k++){
                const float q=k/18.f;
                const auto arc=frame*Rotary(0,-86*q);
                const auto p=at+arc.RotateVector(FVector(.84+.12*q,0,.12*q))*size;
                VaporStroke(p,arc.GetUpVector()*size*(.158f-.146f*q),FLinearColor(1,.46f-.31f*q,.031f),.85f*(1-q),k>0);
            }
        }
    }else if(id==1){
        for(int k=0;k<3;k++)for(int j=0;j<7;j++){
            const float bloom=FMath::SmoothStep(.23f+.31f*k,1.52f+.32f*k,t);
            const float opening=16+(96-27*k)*bloom+3*FMath::Sin(3*spin+j);
            const auto turn=Rotary(0,spin*37+j*51.43f+k*25)*Rotary(-opening);
            Emit("RBloomPetal",at,turn,size*(1.34f-.24f*k));
        }
    }else{
        for(int k=0;k<3;k++){
            const auto spinPlane=Rotary(77+23*k,37*spin+k*66);
            DrawWispRing(at,spinPlane,size*(1.12f+.18f*k),spin*4,.77f*size);
            for(int j=0;j<11;j++){
                const auto frame=spinPlane*Rotary(0,-spin*110+32.73*j);
                Emit("RAmethyst",at+frame.RotateVector(FVector(1.13+.17*k,0,0))*size,frame,.07f*size);
            }
        }
    }
}
void StarlingExit(float t){
    const auto run=FSmokeMotion::escape(t);
    const auto portal=Pos({0,-5.36f},1.61f);
    const auto frame=Rotary(90)*Rotary(0,Time*56);
    if(run.gate>.001f){
        Emit("RDoorway",portal,frame,1.61f*run.gate);
        Emit("RAmethystRing",portal,frame,1.62f*run.gate);
        Emit("RArmillary",portal,frame,1.73f*run.gate);
        DrawWispRing(portal,frame,1.79f*run.gate,Time*5,.94f);
    }
    DrawAster(run.pos,run.dir,run.body,run.step,0,0);
    // Three sparks shed by his cloak fly into the actual objectives. They
    // remain after control returns, so the player can follow the escape.
    for(int j=0;j<3;j++){
        const float u=FMath::SmoothStep(1.38f+.49f*j,4.39f+.14f*j,t);
        if(u<=0)continue;
        const auto mark=FLastDraw::traces[j];
        const auto from=Pos(FSmokeMotion::escape(1.38f+.49f*j).pos,1.24f);
        const auto to=Pos(mark,1.44f);
        if(u>.985f){AdventureEcho(mark,j);continue;}
        const auto point=[&](float f){
            return FMath::Lerp(from,to,double(f))+FVector(.094*FMath::Sin(9*f),0,1.16*FMath::Sin(PI*f));
        };
        Emit(j==0?"RHoney":j==1?"RAmethyst":"RJade",point(u),Rotary(45,Time*200),.24f);
        for(int k=0;k<=16;k++){
            const float q=k/16.f;
            VaporStroke(point(FMath::Max(0.f,u-.29f*q)),FVector(0,0,.14*(1-q)),ShadeInk(j),.84f*(1-q),k>0);
        }
    }
}
