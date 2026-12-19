// Last beat of Big Mamma's death. Hold her actual fall location first,
// then cut to five witnesses standing over the trembling plug. Like the
// browser's panic cast, they never join the wave or affect the replay.
bool SBPanickedCast()const{
    const auto& d=G.dragon;
    return G.map==1&&!G.adventure&&!G.training&&d.round==4&&d.state==11&&d.phase>=.208f;
}
float SBPanicAge()const{return (G.dragon.phase-.208f)*(2.15f/.792f);}
void SBFleeingCast(){
    const float age=SBPanicAge();
    for(int i=0;i<5;i++){
        // Separate reactions. The knight braces, the brute backs up,
        // two point, and the last body turns away from the summons.
        static constexpr float Delay[]={.142f,.04f,.103f,0.f,.196f};
        static constexpr float Brace[]={47.f,-9.f,24.f,33.f,61.f};
        static constexpr float Flinch[]={-1.f,.83f,.6f,-.74f,1.f};
        const float t=age-Delay[i];
        const int model=i==2?6:i%3?4:5;
        const auto* b=Bind[model];
        const float size=model==6?1.22f:model==4?1.f:.951f;
        const float drive=FMath::Max(0.f,t-1.12f);
        const float speed=SBEase(.94f,1.31f,t);
        const float run=drive*6.3f;
        const float angle=(i<2?-1.f:1.f)*(PI-.42f);
        const auto mark=Sim::ventCenter+V{(i-2)*1.13f+FMath::Sin(angle)*run,
            (i%2?.94f:-.03f)-FMath::Abs(i-2)*.52f+FMath::Cos(angle)*run};
        const float heading=180.f+(1-speed)*(i-2)*13.f-FMath::RadiansToDegrees(angle)*SBEase(.89f,1.23f,t);
        const auto facing=Rotary(0,heading);
        const float scared=1-SBEase(.9f,1.35f,t);
        const float scan=Flinch[i]*(SBEase(.02f,.23f,t)-2*SBEase(.34f,.6f,t)+SBEase(.72f,.93f,t));
        const float quick=ReduceMotion?.36f:1.f;
        const float recoil=FMath::Cos(25.f*t+i)*scared*quick;
        const float gait=(drive+(speed*.071f))*17.81f+i*1.74f;
        const float foot=FMath::Sin(gait)*speed;
        const float lean=(.052f+.132f*Flinch[i])*scared+.17f*speed;
        const float height=.028f*recoil+.073f*FMath::Abs(foot)-.037f*scared;
        const auto origin=Pos(mark,height*size);
        const auto torso=Rotary(-lean*57.f,14*scan-13*foot,recoil*2.2f+3*foot);
        const auto world=[&](FVector p){return origin+facing.RotateVector(p*size);};
        const auto upper=[&](int j){return world(b[0]+torso.RotateVector(b[j]-b[0]));};
        const auto head=facing*torso*Rotary(scared*13+3*recoil+3*speed,scan*52,-4*scan);
        Emit(Part[model][0],world(b[0]),facing*torso,size);
        Emit(Part[model][1],upper(1),head,size);
        Emit(Crest[model-4],upper(1),head,size);
        Emit(EyesOfDead[model-4],upper(1),head,size);
        for(int k=0;k<2;k++){
            const float side=k?-1.f:1.f;
            const int a=2+2*k;
            const float pivot=(side*Flinch[i])*(20*scan+17)*scared;
            const auto shoulder=facing*torso*Rotary(32+scared*(Brace[i]+4*recoil)-side*foot*53+pivot,
                9*scan,-side*(17+scared*(24+6*recoil)-.36f*pivot));
            const auto elbow=shoulder*Rotary(54+scared*(21-18*Flinch[i])-side*17*foot,-side*13,side*36);
            Emit(Part[model][a],upper(a),shoulder,size);
            Emit(Part[model][a+1],upper(a)+shoulder.RotateVector((b[a+1]-b[a])*size),elbow,size);
            const int leg=a+4;
            const float bend=FMath::Max(0.f,-side*FMath::Cos(gait))*speed;
            const auto thigh=Rotary(10*scared+speed*23+side*foot*42,0,-side*4);
            const auto shin=thigh*Rotary(-21*scared-55*bend-27*speed);
            const auto knee=b[leg]+thigh.RotateVector(b[leg+1]-b[leg]);
            const auto toe=knee+shin.RotateVector(FVector(0,0,HordeAnkle-b[leg+1].Z));
            Emit(Part[model][leg],world(b[leg]),facing*thigh,size);
            Emit(Part[model][leg+1],world(knee),facing*shin,size);
            Emit(DeathBoots[model-4][k],world(toe),facing*Rotary(-27*bend),size);
        }
    }
}

void SBPyreLens(FVector& eye,FVector& target,float& fov)const{
    const auto& d=G.dragon;
    const float phase=d.phase;
    const auto top=Pos(Sim::ventCenter);
    if(SBPanickedCast()){
        const float t=SBPanicAge();
        const float run=SBEase(.98f,2.12f,t);
        const float shake=ReduceMotion?0.f:SBEase(.26f,1.9f,t);
        eye=top+FVector(-5.29f-.37f*run,.17f-.74f*run,1.26f+run*.51f+.042f*FMath::Sin(t*41)*shake);
        target=top+FVector(3.22f*run,0,1.24f-.17f*run);
        fov=68.f+run*12.f;
        return;
    }
    const bool father=d.round==5;
    const float rise=SBEase(.105f,.415f,phase);
    const float land=SBEase(.58f,.99f,phase);
    const float rumble=ReduceMotion?0.f:SBEase(.06f,.23f,phase)*(1-SBEase(.23f,.53f,phase));
    const float distance=(father?20.4f:14.8f)+2.1f*rise;
    const float arc=ReduceMotion?.30f:.39f-.24f*land;
    eye=top+FVector(-distance*FMath::Cos(arc),distance*FMath::Sin(arc),
        2.75f+rise*1.57f+.135f*FMath::Sin(phase*102)*rumble);
    const auto focus=Pos(d.p,FMath::Max(.23f,d.height+2.58f*d.scale));
    target=FMath::Lerp(top+FVector(0,0,1.72),focus,SBEase(.16f,.36f,phase));
    fov=(father?76.f:73.f)+5.3f*rise-8.4f*land;
}

// Thin branching splits build up pressure across the stone before either
// dragon arrives. For Mamma they close again. Pappa tears the plug out.
void SBFaults(FVector summit,float amount,float age){
    if(amount<=.001f)return;
    const float glow=ReduceFlashes?.52f:1.f;
    for(int i=0;i<11;i++){
        const float angle=2*PI*i/11;
        const FVector radial(FMath::Cos(angle),FMath::Sin(angle),0);
        const auto side=FVector::UpVector^radial;
        const float length=amount*(3.51f+1.16f*FMath::Sin(2.68f*i));
        for(int j=0;j<=10;j++){
            const float f=.1f*j;
            const auto at=summit+radial*(length*f)+side*(.31f*FMath::Sin(f*26+i)*f)+FVector(0,0,.043);
            const float width=(.17f+.061f*FMath::Cos(j*3.5f+i+age*5.f))*amount*(1-f);
            Plasma.Vertex(at-side*width,FLinearColor(.95f,.06f,.003f,0));
            Plasma.Vertex(at,FLinearColor(1,.61f,.18f,.89f*glow));
            Plasma.Vertex(at+side*width,FLinearColor(.95f,.06f,.003f,0));
            if(j)Plasma.Row(3);
        }
    }
}

void SBMountainBreak(){
    if(G.map!=1||!G.volcanoMovie())return;
    const auto& d=G.dragon;
    const auto top=Pos(Sim::ventCenter);
    const bool rise=d.state==12;
    const bool father=rise?d.round==5:d.round==4;
    const float t=d.phase;
    SBFaults(top,rise?1-SBEase(.02f,.24f,t):SBEase(.07f,.97f,t),d.elapsed);
    if(!rise)return;
    const float gain=ReduceFlashes?.54f:1.f;
    const float lift=SBEase(.033f,.21f,t);
    const float heat=lift*(1-SBEase(.49f,.96f,t));
    const float burst=SBEase(.076f,.396f,t);
    const float strength=father?1.f:.61f;
    const float pillar=(father?20.f:12.f)*lift*(1-SBEase(.28f,.91f,t));
    if(pillar>.01f){
        // Leave a deep notch on the camera side. Spray rushes up behind
        // the crown while the face and forelegs stay dark against it.
        const int count=Fast?9:16;
        for(int i=0;i<count;i++){
            const float angle=4.93f*(float(i)/(count-1)-.5f)-.32f;
            const auto axis=FVector(FMath::Cos(angle),FMath::Sin(angle),0);
            const auto side=FVector::UpVector^axis;
            const float plume=pillar*(.45f+.39f*FMath::Cos(angle)+.23f*FMath::Cos(i*7.2f+t*14));
            for(int j=0;j<=14;j++){
                const float u=j/14.f;
                const float pulse=.5f+.5f*FMath::Sin(21*u-38*t+i);
                const float speed=FMath::Sin(24*u-67*t+i*9.96f);
                const auto at=top+axis*(strength*(3.32+u*u*4.1+speed*.19))+
                    side*(.28*FMath::Sin(u*7+i+5*t))+FVector::UpVector*(u*plume);
                const auto width=side*((1.2-u)*(1.28+.43*pulse)*strength);
                const float opacity=heat*gain*(1-u*u);
                const FLinearColor rim(.89f,.041f,.003f,0),hot(1,.116f,.006f,.83f*opacity);
                Plasma.Vertex(at-width,rim);
                Plasma.Vertex(at-width*.44,hot);
                Plasma.Vertex(at,FLinearColor(1,.54f+.21f*pulse,.079f,.96f*opacity));
                Plasma.Vertex(at+width*.44,hot);
                Plasma.Vertex(at+width,rim);
                if(j)Plasma.Row(5);
            }
        }
    }
    // These fragments exist only during the shot. Armed boulder contacts
    // remain exclusively in SurvivalVolcano and display a landing ring.
    const int n=Fast?16:(father?67:38);
    for(int i=0;i<n;i++){
        const float angle=i*2.399963f;
        const float u=FMath::Clamp((t-.062f-.043f*(i%4))/(.42f+.081f*(i%5)),0.f,1.f);
        if(u<=0||u>=1)continue;
        const float r=(1.7f+9.f*u+1.41f*(i%6)*u)*strength;
        const float height=(9.f+2.26f*(i%5))*strength;
        const auto p=top+FVector(FMath::Cos(angle)*r,FMath::Sin(angle)*r,height*4*u*(1-u)-u*1.44);
        const auto size=strength*(.186f+.045f*(i%5))*(1-SBEase(.79f,1.f,u));
        const auto spin=FRotator(u*419+i*93,279*u-i*73,88*u);
        if(i%4==0){
            Put("EWBomb0",p,spin,FVector(size*1.64));Put("EWHot",p,spin,FVector(size*1.64));
        }else Put(Gems(i%3?1:5),p,spin,FVector(size*.48,size*.55,size*1.46));
    }
    const float sun=gain*(1-SBEase(.21f,.61f,t));
    if(sun>.01f&&burst>.01f)
        Band(top+FVector(0,0,.13),12.79f*burst,1,FRotator::ZeroRotator,sun);
}
