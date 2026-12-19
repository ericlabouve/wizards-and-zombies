// Included by the Astra scene. Geometry uses the same four independently checked
// banks as the movement solver, with the complete 5.5 metre height difference
// between the brass dais and the southern strand even in shared camera views.
float Height(Night::V p) const
{
    if(G.map<3)return SurvivalHeight(p);
    if(G.adventure)return AdventureHeight(p);
    auto Ease = [](float t) { t = Night::clamp(t,0,1); return t*t*(3.f-2.f*t); };
    const float Quay=Ease((p.z-11.f)/7.f);
    const float Side=1.24f*Ease((-p.x-7.f)/7.f)-.76f*Ease((p.x-7.f)/7.f);
    return 3.12f*Ease((-p.z-1.f)/12.f)-1.14f*Quay+Side*(1.f-Quay);
}

void Shore()
{
    using V2=Night::V;
    const FVector Zero=FVector::ZeroVector;
    const int Depth=G.crossing.depth;
    const bool cutaway=CouchView();
    const float Bloom=G.won?1.f:(G.descending()&&G.crossing.destination==Night::Simulation::Heal?
        1.f-G.crossing.left/Night::Simulation::HealDuration:0.f);
    const int Season=Bloom>.21f?4:Depth;
    const float T=Time;
    static constexpr const char* Sets[5][4]={
        {"SVault0","SCorona0","SFloor0","SLine0"},
        {"SVault1","SCorona1","SFloor1","SLine1"},
        {"SVault2","SCorona2","SFloor2","SLine2"},
        {"SVault3","SCorona3","SFloor3","SLine3"},
        {"SVault4","SCorona4","SFloor4","SLine4"}
    };
    static constexpr const char* Surf[]={"SSurf0","SSurf1","SSurf2","SSurf3","SSurf4"};
    static constexpr const char* BankKey[]={"SBank0","SBank1","SBank2","SBank3"};
    // In the drowned chamber SVault1 contains a second surface above
    // the floor. A shared camera can rise above it at opposite corners.
    for(int i=0;i<4;i++)
        if(cutaway&&Season==1&&i==0)Put("SVault0",Zero);
        else Put(Sets[Season][i],Zero);
    Put(Surf[Season],FVector(0,0,Season<=1?.045*FMath::Sin(T*1.28f):0.));
    // Keep the spellbook stage unobstructed even in first person.
    if(Reading())return;
    if(Season==4)
    {
        const float Growth=Night::clamp((Bloom-.21f)*1.73f,.012f,1.f);
        Put("SSprouts",FVector(0,0,-.58*(1-Growth)));
        for(int k=0;k<86;k++)
        {
            const float a=2.399963f*k;
            const float Radius=7.f+FMath::Sqrt(float(k)/86.f)*30.f;
            const V2 Point{FMath::Cos(a)*Radius,FMath::Sin(a)*Radius};
            // Leave the healed riverbed open all the way to the horizon.
            if (FMath::Abs(Point.x+1.99f*FMath::Sin(.40f*Point.z))<3.55f) continue;
            const FVector TreeRoot=Pos(Point,-.24f);
            // A wave of spring follows the river toward the old machine.
            // The leaves unfold a beat behind the first branches.
            const float Delay=.34f*(Point.z+37.f)/74.f+.08f*(k%9)/8.f;
            const float Rise=Night::clamp((Growth-Delay)*1.76f,0.f,1.f);
            if(Rise<=0.f)continue;
            // Short orchard at the foot of the instrument. Preserve its
            // silhouette from the ending camera without thinning the grove.
            const float Clearing=Night::clamp(FMath::Abs(Point.x-(9.f-Point.z)*.32f)/5.8f,.32f,1.f);
            const float Size=(.012f+.988f*Rise*Rise*(3.f-2.f*Rise))*(.45f+.68f*(k%13)/12.f)*Clearing;
            const FRotator Lean(0,a*57.29578f,0);
            Put("STrunk",TreeRoot,Lean,FVector(Size));
            const float Canopy=.83f+.17f*Night::clamp((Rise-.24f)*1.8f,0.f,1.f);
            Put("SLeaf",TreeRoot,FRotator(0,Lean.Yaw,1.3f*FMath::Sin(T*1.85f+a)),FVector(Size*Canopy,Size*Canopy,Size));
        }
        return;
    }
    Put(BankKey[Depth],Zero);
    if(Depth==0 || Depth==1)
    {
        Put("SFossil",FVector(32,-23,4),FRotator(7,-20,-18),FVector(1.32));
        Put("SFossil",FVector(-35,18,2),FRotator(12,166,-71),FVector(.83));
        if(Depth==0)
        {
            for(int i=0;i<7;i++)
            {
                const float a=.44f+.871f*i;
                const FVector P(55*FMath::Cos(a),55*FMath::Sin(a),-.45);
                const FVector Scale(.67+.21*(i%4));
                Put("SBelfry",P,FRotator::ZeroRotator,Scale);
                Put("SLamp",P,FRotator::ZeroRotator,Scale);
            }
        }
        else
        {
            if(!cutaway)Put("SBastion1",Zero);
            if(!cutaway)Put("STorus",Zero,FRotator(0,T*1.26f,0));
            // One large ray crosses the open channel. Its calves follow
            // slightly behind, with a second school under the distant surf.
            for(int k=0;!cutaway&&k<6;++k)
            {
                const bool Outer=k>=3;
                const int Rank=k%3;
                const float FollowWake=Rank==0?0.f:Rank==1?1.f:-1.f;
                const float Phase=T*(Outer?.089f:.125f)+.82f*k;
                const float Course=(Outer?2.91f:-.52f)+T*(Outer?.069f:.119f)-Rank*.38f;
                const float Radius=(Outer?29.f:15.f)+FollowWake*3.3f;
                const float Size=(Rank==0?2.07f:1.09f)*(Outer?.75f:1.f);
                const FVector Center(Radius*FMath::Cos(Course),Radius*FMath::Sin(Course),
                    (Outer?13.2f:9.1f)+1.2f*FMath::Sin(Phase*2.6f)+FollowWake*.74f);
                const FQuat Turn=FRotator(7.f*FMath::Cos(Phase*2.6f),
                    90+FMath::RadiansToDegrees(Course),-11+5*FMath::Sin(Phase*2)).Quaternion();
                Put("SRay",Center,Turn.Rotator(),FVector(Size));
                // Use the modeled shoulder pivots and let the smaller rays
                // beat their fins faster before drifting back into a glide.
                const float Beat=T*(Rank==0?1.95f:2.65f)-.73f*k;
                const float Stroke=21.f*FMath::Sin(Beat)*(.68f+.31f*FMath::Cos(.33f*Beat));
                for(int Side : {-1,1}){
                    const FVector RootPoint=Center+Turn.RotateVector(FVector(0,Side*.24*Size,0));
                    const FQuat Wing=Turn*FRotator(0,0,Side*Stroke).Quaternion();
                    Put(Side<0?"SRayL":"SRayR",RootPoint,Wing.Rotator(),FVector(Size));
                }
            }
        }
    }
    else if(Depth==2)
    {
        Put("SBastion2",Zero);
        for(int k=0;!cutaway&&k<5;k++)
        {
            const float a=.69f+1.25664f*k;
            const double Size=k%2?10.:18.;
            Put("SWheel",FVector(48*FMath::Cos(a),48*FMath::Sin(a),10+k*1.8),
                FRotator(15+7*k,a*57.29578f,T*(k%2?1.75f:-1.2f)),FVector(Size));
        }
        if(!cutaway)Put("SWheel",FVector(0,0,21),FRotator(90,1.7*T,0),FVector(32));
    }
    else
    {
        // The giant rings now lie half-buried in salt. Their joints never tick again.
        if(!Reversal())Witnesses();
        Put("SFossil",FVector(38,29,1.5),FRotator(13,28,-74),FVector(1.24));
        Put("SHull",FVector(37,25,-2),FRotator(-21,42,-7),FVector(17));
        Put("SHull",FVector(36,19,-2.8),FRotator(-21,41,-4),FVector(15.5));
        Put("SHull",FVector(-31,-20,-7.7),FRotator(-14,-149,13),FVector(13.2));
    }

    // Use the complete seal mask. The far side may stay shut when only one room
    // is open. Sample small spans to follow the sloping coast without clipping.
    for(int i=0;i<Night::arenas[4].count;i++)
    {
        if(G.submerged(i)) continue;
        const auto& B=Night::arenas[4].walls[i];
        const bool Upright=B.d>B.w;
        // The southern lip is a low breakwater. The seal remains visible
        // above the water, with a clear horizon behind it.
        const bool Strand=Depth==0&&B.z>=11.9f;
        if(B.h>=4)
        {
            const auto At=Pos({B.x,B.z});
            const FVector Scale(B.w,B.d,cutaway?.36f:B.h/2.86f);
            Put("STower",At,FRotator::ZeroRotator,Scale);
            Put("SLight",At,FRotator::ZeroRotator,Scale);
            continue;
        }
        const FRotator Facing(0,Upright?90:0,0);
        const float Width=Upright?B.d:B.w;
        const int Segments=FMath::CeilToInt(Width/1.23f);
        for(int k=0;k<Segments;k++)
        {
            const float t=((k+.5f)/Segments-.5f)*Width;
            V2 P{B.x+(Upright?0:t),B.z+(Upright?t:0)};
            Put("SFence",Pos(P),Facing,FVector(1.,Width/Segments,Strand?.29:cutaway?.43:1.));
        }
    }
    for(int i=0;i<G.arena().roomCount;i++)
    {
        const auto& Seal=G.arena().seals[i];
        for(int j=0;j<Seal.count;j++)
        {
            if(!G.sealed(i,j)) continue;
            const auto& H=Seal.holes[j];
            const FRotator Facing(0,H.vertical?90.:0.,0);
            const int Teeth=FMath::CeilToInt(H.w/.56f);
            for(int k=0;k<Teeth;k++)
            {
                const float u=(k+.5f)/Teeth-.5f,t=u*H.w;
                V2 P{H.x+(H.vertical?0:t),H.z+(H.vertical?t:0)};
                const float Pulse=.05f*FMath::Sin(k*.67f+T*2.f);
                Put("STooth",Pos(P),Facing,FVector(1.,H.w/Teeth, (cutaway?.31f:Depth==0&&i==4?.48f:1.f)*(.86f+.47f*FMath::Abs(u)+Pulse)));
            }
            const auto Medallion=Pos({H.x,H.z},cutaway?.77f:Depth==0&&i==4?.88f:1.51f);
            Put("SLock",Medallion,Facing);
            Put("SKey",Medallion,Facing,FVector(1.+.015*FMath::Sin(T*2.f)));
        }
    }
    for(int i=0;i<G.entryCount();++i)
    {
        const auto Site=G.entry(i);
        if(Site.portal) continue;
        const FRotator Heading(0,Yaw(Site.inward),0);
        const auto At=Pos(Site.sill);
        Put("SMouth",At,Heading);
        if(G.entryActive(i)) Put("SWell",At+FVector(0,0,.02*FMath::Sin(i+T*3.)),Heading);
    }
}
