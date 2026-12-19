// The fractured road Aster reactivates. Reconstruction follows the simulation
// curve. Marks approach in travelled metres, never on a cosmetic clock.
void StormCauseway(){
    // A single cross-section contains both the glass lane and its boundary
    // ribbons. Cache each sample of the track tangent, including the two
    // seats on the same display, so arch and lane cannot shear apart.
    const float time=Time*(ReduceMotion?.31f:1.f);
    const auto& rider=Sky.players[FSharedFlight::watch(Sky,Seat)];
    float graze[2]{};
    for(int side:{-1,1}){
        auto& heat=graze[side>0];
        for(int seat=0;seat<(SharedRun()?2:1);seat++){
            const auto& owner=SharedRun()?Sky.players[seat]:rider;
            if(owner.hp>0)heat=FMath::Max(heat,FMath::SmoothStep(8.2f,9.36f,owner.x*side));
        }
    }
    const int strips=Fast?4:8;
    const int cuts=Fast?58:88;
    const int width=2*strips+13;
    const float intensity=Sky.stage==FFlight::Summon?.37f:1.f;
    for(int k=0;k<=cuts;k++){
        const float d=-19.f+180.f*k/cuts;
        const float u=Sky.distance+d;
        const auto at=AirAt(0,-.35f,d);
        const float veil=(1-FMath::SmoothStep(97.f,158.f,d))*intensity;
        const float sheen=.068f*FMath::Sin(.763f*u-.73f*time);
        const auto rail=[&](int sign){
            const float heat=graze[sign>0]*(1-FMath::SmoothStep(4.f,29.f,d));
            const float lift=.135f*FMath::Sin(u*.143f+1.33f*sign);
            const FLinearColor edge=FMath::Lerp(FLinearColor(.069f,.71f,.98f),FLinearColor(.98f,.235f,.057f),heat);
            const auto emit=[&](double x,double z,FLinearColor c,float a){
                c.A=veil*a;
                SeaSurface.Vertex(at+FVector(0,sign*x,z),c);
            };
            for(int i=0;i<=5;i++){
                switch(sign<0?5-i:i){
                    case 0:emit(8.69,.04,edge,.39f);break;
                    case 1:emit(9.03,.16+lift,FLinearColor(.92f,.48f,.136f),.86f);break;
                    case 2:emit(9.32,.08,edge,.65f);break;
                    case 3:emit(9.76,.26-lift,edge,.97f);break;
                    case 4:emit(9.92,.29-lift,FLinearColor(.73f,.95f,1),.92f);break;
                    case 5:emit(10.71,.32,edge,0.f);break;
                }
            }
        };
        rail(-1);
        for(int i=-strips;i<=strips;i++){
            const float x=i*(8.32f/strips);
            const float tide=FMath::Sin(1.2f*x+.031f*u+1.7f*FMath::Cos(u*.114f-.52f*time));
            const float hue=.52f+.38f*tide+sheen;
            const float alpha=.41f+FMath::Square(x*.054f);
            const FLinearColor ink(.038f+.062f*(1-hue),.077f+.22f*hue,.32f+.28f*hue,alpha*veil);
            SeaSurface.Vertex(at+FVector(0,x,.04*tide),ink);
        }
        rail(1);
        if(k)SeaSurface.Row(width);
    }
    // A brass sextant marks every fourth course tile, like the browser
    // raceway. Its feet sit outside the steering volume. Sink each emerging
    // arch vertically rather than scaling it across the playable corridor.
    if(Sky.stage!=FFlight::Summon){
        constexpr float spacing=96;
        const int next=FMath::FloorToInt((Sky.distance-58.f)/spacing);
        for(int j=0;j<3;j++){
            const float d=(next+j)*spacing+58.f-Sky.distance;
            if(d<-25||d>177)continue;
            const float rise=FMath::SmoothStep(116.f,177.f,d);
            const auto at=AirAt(0,-42*rise,d);
            Put("SKSextant",at);Put("SKMeridian",at);
        }
    }
    const FLinearColor cyan(.21f,.86f,1,.57f);
    for(int j=0;j<7;j++){
        const float d=24*j-FMath::Fmod(Sky.distance,24.f);
        const float gain=.81f*(1-FMath::SmoothStep(66.f,125.f,d))*intensity;
        if(d<-14||gain<=0)continue;
        for(int sign:{-1,1}){
            const float heat=graze[sign>0];
            FLinearColor hue=FMath::Lerp(cyan,FLinearColor(1,.34f,.08f,.81f),heat);
            for(int p=0;p<=3;p++){
                const auto at=AirAt(sign*p*.51f,-.244f,d-p*.34f);
                const FVector across(.159,0,0);
                hue.A=gain*(1-.23f*p);
                auto clear=hue;clear.A=0;
                Plasma.Vertex(at-across,clear);Plasma.Vertex(at,hue);Plasma.Vertex(at+across,clear);
                if(p)Plasma.Row(3);
            }
        }
    }
    // Air streamers stay outside the stable central reticle, including when
    // the player is on the rail. Boost stretches the trails continuously.
    if(ReduceMotion)return;
    const float turbo=FMath::Min(1.f,(SharedRun()?FMath::Max(Sky.players[0].turbo,Sky.players[1].turbo):rider.turbo)*3);
    for(int i=0;i<(Fast?36:92);i++){
        const float scroll=47.11f*i-Sky.distance;
        const float d=scroll-77.f*FMath::FloorToFloat(scroll/77.f)-8.f;
        const float z=(i*109%31)*.38f-.93f;
        const float x=(i&1?-1:1)*(10.54f+.49f*(i*5%19));
        const FVector at=AirAt(x,z,d);
        const FVector stretch(.71+2.39*turbo,0,0);
        const FVector lift(0,0,.014+.017*turbo);
        const float fade=FMath::SmoothStep(-8.f,-3.f,d)*(1-FMath::SmoothStep(19.f,62.f,d));
        const float opacity=fade*(.45f+.41f*turbo)*intensity;
        for(int k=0;k<=2;k++){
            const auto p=at+stretch*k;
            Plasma.Vertex(p-lift,FLinearColor(.57f,.82f,1,0));
            Plasma.Vertex(p,FLinearColor(.76f,.92f,1,k==1?opacity:0));
            Plasma.Vertex(p+lift,FLinearColor(.57f,.82f,1,0));
            if(k)Plasma.Row(3);
        }
    }
}
