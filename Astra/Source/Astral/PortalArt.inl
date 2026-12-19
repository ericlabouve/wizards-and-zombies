// Unsealing and traversal on the three returning Endless grounds. All
// positions and eligibility come from the simulation. No interaction tests,
// input timers, gameplay random numbers or render targets are added here.
struct FThresholdMotion{
    float Closed[6][7]{},Wake[2]={-100,-100},Crossed[4]={-100,-100,-100,-100};
    uint8 History[6]{};
    int Ground=-1,Opened=0;
    float Clock=-1;
} Threshold;

void StartThresholds(){
    if(Threshold.Ground!=G.map||G.age<Threshold.Clock){
        Threshold={};
        Threshold.Ground=G.map;Threshold.Opened=G.opened;
    }
    Threshold.Clock=G.age;
}
void CrossThreshold(const Night::Event& event){
    if(G.map!=0||event.type!=Night::BlinkTravel||event.slot!=-1)return;
    StartThresholds();
    for(int i=0;i<4;i++){
        const V delta=event.a-Sim::AbbeyPairs[i].center;
        if(delta.dot(delta)>3.39f)continue;
        Threshold.Crossed[i]=Threshold.Crossed[i^1]=Time;
        SoundStage.Cue(TEXT("srift"),event.who==Seat?.43f:.18f);
        break;
    }
}

// The emblem stays over the lair once the lock is bought. On the overhead
// camera or between the chase camera and a passer-by, leave the path clear.
void WyrmArch(const Night::Opening& gap,const FRotator& face){
    if(CouchView()||SurvivalBossMovie())return;
    const auto center=Pos({gap.x,gap.z});
    const auto toEye=Lens->GetActorLocation()*.01-center;
    if(toEye.SizeSquared()>42*42)return;
    const auto toHero=Pos(G.party[Seat].p)-center;
    const bool between=gap.vertical?toHero.Y*toEye.Y<=0:toHero.X*toEye.X<=0;
    if(between&&FMath::Abs(gap.vertical?toHero.X:toHero.Y)<gap.w*.5f+1.76f)return;
    static const char* const frame[]={"PACrest0","PACrest1","PACrest2"};
    static const char* const glow[]={"PAEyes0","PAEyes1","PAEyes2"};
    const float top=PickupPlinth({gap.x,gap.z},gap.w*.49f);
    const FVector at=center+FVector(0,0,4.19+top*.43f);
    for(int i=0;i<2;i++){
        const FRotator angle(0,face.Yaw+i*180,0);
        const auto side=at+angle.RotateVector(FVector(.073,0,0));
        Put(frame[G.map],side,angle,FVector(1,gap.w/5.f,1));
        Put(glow[G.map],side,angle,FVector(1,gap.w/5.f,1));
        if(G.map==1&&!Fast&&toEye.SizeSquared()<21*21){
            // Caldera ignition coils pulse between the ceramic sockets and
            // the upper horns. Smooth the envelope for reduced flashes.
            for(int edge:{-1,1}){
                const float t=Time*(ReduceMotion?1.93f:5.81f)+edge*1.9f+i*3.13f;
                const float flare=ReduceFlashes?.31f:FMath::SmoothStep(-.19f,.89f,FMath::Cos(t*.71f));
                if(flare<=.018f)continue;
                for(int k=0;k<=12;k++){
                    const float q=k/12.f,h=FMath::Sin(PI*q);
                    const float x=.06f+h*.13f*FMath::Cos(81*q+t);
                    const float y=edge*gap.w*.20f*(2.63f-1.79f*q);
                    const float z=.32f+.69f*q+h*(.21f+.11f*FMath::Sin(57*q+t*2.21f));
                    const FVector pt=side+angle.RotateVector(FVector(x,y,z));
                    FLinearColor a(.23f,.63f,1.f,0);
                    Plasma.Vertex(pt-FVector::UpVector*.042,a);
                    a.A=flare;Plasma.Vertex(pt,a);
                    a.A=0;Plasma.Vertex(pt+FVector::UpVector*.042,a);
                    if(k)Plasma.Row(3);
                }
            }
        }
    }
}

void BrokenSeal(V center,float width,bool vertical,float age,float height){
    if(age<=0||age>=1.16f)return;
    const float t=age/1.16f;
    const float brightness=(1-FMath::SmoothStep(.18f,1.f,t))*(ReduceFlashes?.56f:1.f);
    const int n=Fast?13:32;
    for(int j=0;j<n;j++){
        const float angle=j*2.4f;
        const float weight=FMath::Frac(j*.618034f);
        const float side=FMath::Cos(angle);
        const float x=side*width*(.13+.34*weight+t*.17);
        const float y=(weight-.5f)*1.89f*t;
        const auto p=center+(vertical?V{y,x}:V{x,y});
        const float rise=G.map==0?t*(.75+1.31f*weight-3.75f*t):
            G.map==1?t*(1.28f+1.41f*weight-.43f*t):t*(1.21f+FMath::Sin(angle+6*t)*.41);
        const auto at=Pos(p,FMath::Max(.047f,height*(1.38f+.62f*FMath::Sin(angle)+rise)));
        const float size=(.064f+.082f*weight)*brightness;
        const FRotator rot(227*t,j*37,t*178+angle*57);
        if(G.map==2&&j%3)Put("FXFrond",at,rot,FVector(size*1.68));
        else Put(Gems(j%3==0?5:G.map==1?1:G.map==2?2:6),at,rot,
                 FVector(.38,.38,G.map==1?1.74:1)*size);
    }
}

void SurvivalSeals(){
    StartThresholds();
    const bool overhead=CouchView();
    const float height=overhead?.39f:1.f;
    const auto& level=G.arena();
    int lair=0;
    for(int r=1;r<level.roomCount;r++)if(level.seals[r].cost>level.seals[lair].cost)lair=r;
    for(int i=0;i<level.roomCount;i++){
        const auto& gate=level.seals[i];
        for(int j=0;j<gate.count;j++){
            const auto& h=gate.holes[j];
            const V center{h.x,h.z};
            if(WardenForeground(center,h.w*.5f))continue;
            const bool dragonGate=i==lair||h.from==lair;
            const FRotator yaw(0,h.vertical?90:0,0);
            if(dragonGate)WyrmArch(h,yaw);
            const bool sealed=G.sealed(i,j);
            if(sealed){
                Threshold.History[i]|=1<<j;
                Threshold.Closed[i][j]=G.age;
            }else if(!(Threshold.History[i]&(1<<j)))continue;
            const float age=G.age-Threshold.Closed[i][j];
            if(age>=1.16f)continue;
            BrokenSeal(center,h.w,h.vertical,age,height);
            if(age>=.75f)continue;
            // The central rods drop first, the outside pairs following them.
            // Each segment follows the actual slope to avoid a false gap.
            const int count=FMath::CeilToInt(h.w/.48f);
            const int hue=dragonGate?4:G.map==0?5:G.map==1?1:2;
            const float unlock=FMath::SmoothStep(0.f,.22f,age);
            const float pulse=ReduceMotion?1.f:1.f+.025f*FMath::Sin(4*Time);
            const bool near=(G.party[Seat].p-center).length()<15||overhead;
            for(int k=0;k<count;k++){
                const float side=((k+.5f)/count-.5f);
                const V p{h.x+(h.vertical?0.f:side*h.w),h.z+(h.vertical?side*h.w:0.f)};
                const float delay=ReduceMotion?0.f:.36f*FMath::Abs(side);
                const float u=FMath::SmoothStep(delay,.53f+delay,age);
                if(u>=1.f)continue;
                Put("EWGrille",Pos(p,-height*3.43f*u),yaw,FVector(1,2*h.w/count,height));
                if(!near)continue;
                // Fine horizontal threads on each face trace the blocked
                // opening while preserving sight of the sleeping dragon.
                const float a=side-.51f/count,b=side+.51f/count;
                const V left=center+(h.vertical?V{0,a*h.w}:V{a*h.w,0});
                const V right=center+(h.vertical?V{0,b*h.w}:V{b*h.w,0});
                const float z=height*(overhead?3.04f:1.44f)-height*3.43f*u;
                const float strength=(1.f-u)*(dragonGate?.61f:.42f)*(ReduceFlashes?.66f:1.f);
                FLinearColor tint=dragonGate?FLinearColor(1,.24f,.037f):G.map==0?
                    FLinearColor(.94f,.59f,.19f):G.map==1?FLinearColor(1,.38f,.042f):FLinearColor(.19f,.95f,.48f);
                for(auto edge:{left,right}){
                    const float width=height*(.32f+.067f*FMath::Sin(3*Time+side*6));
                    tint.A=0; Plasma.Vertex(Pos(edge,z-width),tint);
                    tint.A=strength; Plasma.Vertex(Pos(edge,z),tint);
                    tint.A=0; Plasma.Vertex(Pos(edge,z+width),tint);
                }
                Plasma.Row(3);
            }
            if(unlock>=1.f)continue;
            const auto at=Pos(center,height*(overhead?3.23f:1.47f)+.26f*unlock);
            const FRotator latch(overhead?90:0,yaw.Yaw,unlock*(ReduceMotion?0:42));
            Put("EWLock",at,latch,FVector(overhead?.52:1.,h.w/5,overhead?.62:1.)*(1-unlock));
            Put("EWKey",at,latch,FVector(overhead?.56:1.,pulse,overhead?.84*pulse:pulse)*(1-unlock));
            if(near){
                const float size=(overhead?.52f:.64f)*pulse*(1-unlock);
                for(int s:{-1,1}){
                    if(s<0&&overhead)continue;
                    const auto hub=at+latch.RotateVector(FVector(.223*s,0,0));
                    Band(hub,size,hue,FRotator(overhead?0:90,yaw.Yaw,0),.42f);
                }
            }
        }
    }
}

void MovingSilver(FVector center,FVector normal,FVector right,FVector up,int pair,float life,float blink,bool close){
    const bool live=life>.003f;
    const auto view=(Lens->GetActorLocation()*.01-center).GetSafeNormal();
    const float eye=(view|right)*.49f;
    const float speed=ReduceMotion?.34f:1.f;
    const float t=Time*speed*(pair?-.87f:1.17f);
    // A logarithmic spiral and two superimposed ripples suggest depth using
    // a single translucent polar mesh. The dormant surface has only a broad
    // silver glancing reflection, with no spinning or coloured light.
    const bool detailed=close&&live&&!Fast;
    const int rings=detailed?31:live?16:6,sides=detailed?68:live?42:24;
    const FLinearColor first=pair?FLinearColor(1,.46f,.09f):FLinearColor(.08f,.67f,1);
    const FLinearColor second=pair?FLinearColor(.72f,.04f,.13f):FLinearColor(.35f,.08f,.89f);
    const float flash=blink*(ReduceFlashes?.16f:.56f);
    for(int j=0;j<=rings;j++){
        const float u=float(j)/rings;
        const float r=u*(.43f+.57f*u);
        const float twist=3.31f*FMath::Loge(.2f+r)+t;
        for(int k=0;k<=sides;k++){
            // Wind the geometry with the stream. Its narrow white glints
            // keep a stable width rather than blinking across fixed wedges.
            const float lane=k*2*PI/sides;
            const float a=lane+twist*life,x=r*FMath::Cos(a),y=r*FMath::Sin(a);
            const auto p=center+right*(x*1.76f)+up*(y*1.76f)+normal*(.021+.057*r*r);
            const float stripe=1.f-FMath::SmoothStep(0.f,.32f,FMath::Abs(x-y*.61f-eye));
            FLinearColor color(.49f,.61f,.82f,.017f+.107f*stripe+.052f*r*r*r);
            if(live){
                const float phase=lane+.153f*FMath::Sin(a*4+9*r+2*t);
                const float light=.5f+.5f*FMath::Cos(3*phase+.46f*FMath::Sin(6*phase+1.21f*t));
                const float lace=.5f+.5f*FMath::Cos(7*phase-5*r+.31f*t);
                const float front=1-FMath::SmoothStep(.03f,.19f,FMath::Abs(r-1+blink));
                const float ring=1-FMath::SmoothStep(0.f,.052f,FMath::Abs(r-.214f));
                const float rim=FMath::SmoothStep(.886f,1.f,r);
                const float centerFade=FMath::SmoothStep(.058f,.26f,r);
                auto ink=FMath::Lerp(first,second,.5f+.5f*FMath::Sin(2*phase+1.7f*t+3*r));
                const float glow=(.049f+.66f*light*light+.145f*lace*lace)*centerFade+.48f*ring+.26f*rim;
                const float silver=FMath::Square(light*lace)*.63f*centerFade+.32f*rim+.11f*ring;
                ink=FMath::Lerp(ink, FLinearColor(.78f,.95f,1.f),silver);
                ink.A=FMath::Clamp(glow+flash*front,0.f,1.f);
                color=FMath::Lerp(color,ink,life);
            }
            Plasma.Vertex(p,color);
        }
        if(j)Plasma.Row(sides+1);
    }
}

// A shallow pool of converging light and two arrows indicate which face
// accepts walk-through travel, including when the camera is overhead.
void MirrorPool(FVector base,FVector normal,FVector right,int pair,float opening,float blink){
    const float t=Time*(ReduceMotion?.17f:.68f);
    const float strength=opening*(ReduceFlashes?.69f:1.f);
    const FLinearColor warm=pair?FLinearColor(1,.39f,.055f):FLinearColor(.038f,.52f,1);
    const FLinearColor cool=pair?FLinearColor(.91f,.047f,.18f):FLinearColor(.36f,.082f,.97f);
    constexpr int spans=30;
    for(int ring=0;ring<4;ring++){
        const bool fixed=ring==3;
        const float u=fixed?.67f:1-FMath::Frac((ring+t)/3);
        const float r=3.07f*u;
        const float alpha=fixed?.44f:.24f*FMath::Sin(PI*u);
        const float width=fixed?.042f:.36f*u;
        for(int n=0;n<=spans;n++){
            const float phi=n*PI/spans;
            const auto dir=normal*FMath::Sin(phi)+right*FMath::Cos(phi);
            auto col=FMath::Lerp(warm,cool,.5f+.5f*FMath::Cos(3*phi+t));
            col.A=0;Plasma.Vertex(base+dir*(r-width),col);
            col.A=strength*alpha*(1+.43f*blink);Plasma.Vertex(base+dir*r,col);
            col.A=0;Plasma.Vertex(base+dir*(r+width),col);
            if(n)Plasma.Row(3);
        }
    }
    for(int arrow=0;arrow<2;arrow++){
        FLinearColor light=FMath::Lerp(warm,FLinearColor(1,1,1),.38f);
        const float pulse=.74f+.19f*FMath::Cos(2*PI*t+arrow*2);
        for(int k=-1;k<=1;k++){
            const FVector point=base+normal*(.55f+arrow*.44f+FMath::Abs(k)*.42f)+right*(k*.45f);
            light.A=0;Plasma.Vertex(point-normal*.11,light);
            light.A=strength*pulse;Plasma.Vertex(point,light);
            light.A=0;Plasma.Vertex(point+normal*.11,light);
            if(k!=-1)Plasma.Row(3);
        }
    }
}

void SurvivalMirrors(){
    StartThresholds();
    const bool overhead=CouchView();
    const float height=overhead?.34f:1.f;
    for(int i=0;i<4;i++){
        const auto& mirror=Sim::AbbeyPairs[i];
        if(!(G.opened&(1<<mirror.room)))continue;
        const int rooms=(1<<mirror.room)|(1<<Sim::AbbeyPairs[i^1].room);
        const float yaw=Yaw(mirror.inward);
        const FVector at=Pos(mirror.center,1.79f*height);
        const FVector normal(-mirror.inward.z,mirror.inward.x,0),right(-normal.Y,normal.X,0);
        const FRotator pose(0,yaw,0);
        Put("EWMirror",at,pose,FVector(1,1,height));
        Put("EWGlass",at,pose,FVector(1,1,height));
        const bool live=(G.opened&rooms)==rooms;
        const int pair=i/2;
        if(live&&(Threshold.Opened&rooms)!=rooms)Threshold.Wake[pair]=Time;
        const float opening=live?FMath::SmoothStep(0.f,.79f,Time-Threshold.Wake[pair]):0.f;
        const float blink=1-FMath::SmoothStep(0.f,.78f,Time-Threshold.Crossed[i]);
        const float range=(Lens->GetActorLocation()*.01-at).SizeSquared();
        const bool nearby=range<(Fast?196.f:400.f);
        if(live||nearby)MovingSilver(at,normal,right,FVector::UpVector*height,pair,opening,blink,nearby);
        if(opening<.001f)continue;
        const float angle=(i%2?1:-1)*Time*(ReduceMotion?12:59);
        if(nearby||overhead)MirrorPool(Pos(mirror.center,.036f),normal,right,pair,opening,blink);
        if(!overhead)Band(at+normal*.089f,1.73f*opening,pair?5:0,FRotator(90,yaw,0),.48f);
        if(overhead)Put("EWPortal",Pos(mirror.center,.046f),
            FRotator(90,yaw-angle*.72f,0),FVector(.25,1,1)*opening);
        if(range<(Fast?144.f:361.f)){
            const float power=opening*(1+.39f*blink);
            for(int k=0;k<(Fast?6:15);k++){
                const float u=FMath::Frac(Time*(ReduceMotion?.094f:.382f)+k*.617f);
                const float a=2.4f*k+u*(i%2?3.8f:-3.8f);
                const float r=1.67f*(1-u*u);
                const auto p=at+normal*(.24f+.97f*(1-u)+.78f*blink)+
                    (right*FMath::Cos(a)+FVector::UpVector*(height*FMath::Sin(a)))*r;
                const float size=power*.053f*FMath::Sin(PI*u);
                Put(Gems(k%3==0?6:pair?5:0),p,FRotator(0,yaw,angle+k*23),FVector(size,size,size*1.74f));
            }
        }
    }
    Threshold.Opened=G.opened;
}

void LairThreshold(V p){
    const auto at=Pos(p,PickupPlinth(p,1.15f));
    Put("PABreach",at);
    Put("PAMarks",at+FVector::UpVector*.089,FRotator(0,Time*(ReduceMotion?9:31),0));
    Band(at+FVector::UpVector*.12,.58f,3,FRotator::ZeroRotator,.33f);
}

// The nest is scenery, separate from fallen shards. Keep it anchored to
// the original lair even as the guardian turns, takes off and pursues prey.
void SurvivalTreasure(){
    const auto& d=G.dragon;
    if(!d.round||d.room<0||d.room>=G.arena().roomCount||G.craterOpen||WardenForeground(d.lair,2.24f))return;
    const auto& site=Sim::dragonSites[G.map][d.room];
    const V approach=(site.portal-site.nest).unit();
    const V across{-approach.z,approach.x};
    const auto center=d.lair;
    const float tilt=FMath::RadiansToDegrees(FMath::Atan((Height(center+approach)-Height(center-approach))*.5f));
    const float bank=FMath::RadiansToDegrees(FMath::Atan((Height(center-across)-Height(center+across))*.5f));
    const FRotator face(tilt,Yaw(approach),bank);
    const auto base=Pos(center,.032f);
    const float distance=(Lens->GetActorLocation()*.01-base).SizeSquared();
    if(distance>(Fast?529.f:1156.f))return;
    const float seconds=Time*(ReduceMotion?.27f:1.f);
    const bool detail=!Fast&&distance<256.f;
    if(G.map==0){
        Put("PAHoard",base,face);
        const auto seat=base+face.RotateVector(FVector(.34,-1.44,.242));
        Put("PACrown",seat,FRotator(0,face.Yaw,8));
        if(!detail)return;
        for(int j=0;j<6;j++){
            const float age=FMath::Frac(.419f*seconds+j*.618f);
            if(age>.081f)continue;
            const auto coin=base+face.RotateVector(FVector(.27+.14*FMath::Sin(j*1.9),
                (j%2?1.49:-1.5)+.117*FMath::Cos(j*2.7),.293));
            const float size=.043f*FMath::Sin(PI*age/.081f);
            Put(Gems(5),coin,FRotator(0,seconds*82,0),FVector(size,size,size*1.7));
        }
    }else if(G.map==1){
        const auto anchor=base+face.RotateVector(FVector(-1.08,1.04,0));
        Put("PAFurnace",anchor,face);
        const float pulse=1+.063f*FMath::Sin(2.28f*seconds);
        Put("PACoal",anchor+face.RotateVector(FVector(0,0,.75)),FRotator(7,43*seconds,26*seconds),FVector(.86f*pulse));
        if(!detail)return;
        for(int j=0;j<9;j++){
            const float t=FMath::Frac(seconds*.61f+j*.618f);
            const auto spark=anchor+FVector(.34*FMath::Cos(j*2.4f+t),.34*FMath::Sin(j*2.4f+t),.86+t);
            Put(Gems(j%3?1:5),spark,FRotator(t*97,34*j,0),FVector(.029*FMath::Sin(t*PI)));
        }
    }else{
        const auto nest=base+face.RotateVector(FVector(-.86,-1.09,0));
        Put("PANest",nest,face);
        for(int i=0;i<4;i++){
            static const FVector clutch[]={{0,-.52,.127},{-.39,.16,.14},{.17,.61,.139},{.41,-.092,.17}};
            static constexpr float shell[]={.87f,1.04f,.74f,.67f};
            const auto p=nest+face.RotateVector(clutch[i]);
            const float t=FMath::Frac(seconds*.156f+i*.231f);
            const float rock=t<.087f?FMath::Sin(t*PI/.087f)*FMath::Sin(t*183)*6.f:0.f;
            const float lean=i==0?-12.f:8.f+2*i;
            Put("PAEgg",p,FRotator(5,face.Yaw,lean+rock),FVector(shell[i]));
            if(detail&&t<.157f){
                const float flash=.034f*FMath::Sin(PI*t/.157f);
                Put(Gems(2),p+FVector(0,0,.83f*shell[i]+2.81f*t),FRotator(0,89*t,0),FVector(flash));
            }
        }
    }
}
