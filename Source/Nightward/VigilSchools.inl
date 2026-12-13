// Included in FSceneState. Timed compositions borrow the same three meshes
// as hit sparks, but pose each part directly instead of spawning every frame.
struct FSchoolCast
{
    int Seat=0, Hero=0, Slot=0, Count=0;
    float Time=0, Life=0, Radius=0, LastPod=-1;
    bool bSeed=false;
    FVector Start, Hand, Aim, Forward, Nodes[9];
    int Victims[9]={};
};
struct FSchoolPart
{
    FMesh* Mesh;
    uint32 Hue;
};
TArray<FSchoolCast> SchoolCasts;
// Long-lived plants must survive the cap on transient casts. Their zone
// owns the ground position and remains live through the final impact.
FSchoolCast GroundSentries[2]{};
float SentryFade[2]={};
TArray<FSchoolPart> SchoolParts[3];
int SchoolUsed[3]={};

// Lower the rendered body as the simulation draws it towards the eye.
// Never change the enemy position used for aiming, damage or navigation.
float WhirlpoolDepth(const Night::Simulation& Game,const Night::Actor& Actor) const
{
    float Depth=0;
    if(Actor.entrySlot)return Depth;
    for(const auto& Zone:Game.zones)
    {
        if(Zone.life<=0 || Zone.slot!=8 || Game.party[Zone.owner].type!=0)continue;
        const auto& Spell=Game.spell(Zone.slot,Zone.owner);
        const float Distance=(Actor.p-Zone.p).length();
        const float Age=Spell.duration-Zone.life;
        const float Immersion=Ease(1-Distance/Spell.radius)*Ease(Age*2)*Ease(Zone.life*4);
        Depth=FMath::Max(Depth,Immersion*(.78f+.09f*FMath::Sin(4*PI*Age)));
    }
    return Depth;
}

void TrimSchools()
{
    for(int I=0;I<3;++I)
    {
        auto& Parts=SchoolParts[I];
        while(Parts.Num()>SchoolUsed[I])
        {
            FMesh* Part=Parts.Pop(EAllowShrinking::No).Mesh;
            Part->SetVisibility(false);
            Spare[I].Add(Part);
        }
        SchoolUsed[I]=0;
    }
}

void SchoolPart(EShape Shape,uint32 Hue,FVector P,FVector Axis,float Width,float Height)
{
    const int Index=int(Shape);
    if(Width<.001f || Height<.001f || SchoolUsed[0]+SchoolUsed[1]+SchoolUsed[2]>=176)return;
    const int At=SchoolUsed[Index]++;
    auto& Parts=SchoolParts[Index];
    if(At==Parts.Num())
    {
        auto& Pool=Spare[Index];
        const auto& Geo=Shape==EShape::Ring?RingShape:Shape==EShape::Beam?BeamShape:ShardShape;
        auto* Part=Pool.IsEmpty()?MeshAt(Geo,P):Pool.Pop(EAllowShrinking::No);
        Part->SetVisibility(true);
        Parts.Add(FSchoolPart{Part,0});
    }
    auto& Part=Parts[At];
    if(Part.Hue!=Hue)
    {
        Part.Mesh->SetMaterial(0,Paint(Hue));
        Part.Hue=Hue;
    }
    const auto Turn=Axis.IsNearlyZero()?FQuat::Identity:FQuat::FindBetweenNormals(Up,Axis.GetSafeNormal());
    Part.Mesh->SetWorldTransform(FTransform(Turn,P,FVector(Width,Width,Height)));
}

void BeginSchool(const Night::Simulation& Game,int EventIndex)
{
    const auto& Event=Game.events[EventIndex];
    if(Event.slot<1 || Event.slot>9 || Event.who<0 || Event.who>=Game.localPlayers)return;
    static constexpr float Lives[4][10]={
        {0,6,3.2f,1.05f,6,2.5f,1.05f,7,3.5f,3.2f},
        {0,1.05f,1.38f,4,1.45f,2.25f,2.1f,3,5,2.45f},
        {0,2.25f,2.5f,7,1.25f,9,3,1.65f,0,2.55f},
        {0,.85f,2.4f,1.5f,1.15f,4.7f,5,2.45f,8,1.35f}
    };
    FSchoolCast C{};
    C.Seat=Event.who;
    C.Hero=Game.party[C.Seat].type;
    if(C.Hero<0 || C.Hero>=4)return;
    C.Slot=Event.slot;
    C.bSeed=Event.type==Night::SeedShot;
    C.Life=C.bSeed?Event.size:Lives[C.Hero][C.Slot];
    if(C.Life<=0)return;
    C.Start=Position(Event.a,.08f);
    C.Hand=C.bSeed?C.Start:WandPoint(Game,C.Seat);
    C.Aim=Position(Event.b,.08f);
    C.Forward=(C.Aim-C.Start).GetSafeNormal();
    if(C.Forward.IsNearlyZero())C.Forward=Position(Game.party[C.Seat].dir).GetSafeNormal();
    if(C.Forward.IsNearlyZero())C.Forward=FVector(1,0,0);
    const auto& Spell=Game.spell(C.Slot,C.Seat);
    C.Radius=Spell.radius*100;
    if(C.bSeed)
    {
        C.Hand=C.Start+Up*161+C.Forward*93;
        auto& Plant=GroundSentries[C.Seat];
        if(Plant.Slot==C.Slot){
            Plant.Forward=C.Forward;
            Plant.LastPod=Plant.Time;
        }
    }
    // Use the exact chain or wall-clipped lane recorded by releaseCast.
    if(Spell.kind==Night::chain || Spell.kind==Night::pierce)
    {
        C.Nodes[C.Count++]=C.Aim+Up*113;
        for(int I=EventIndex+1;I<Game.eventCount && C.Count<9;++I)
        {
            const auto& Link=Game.events[I];
            if(Link.type==Night::Release)break;
            if(Link.type!=Night::Beam || Link.slot!=C.Slot)continue;
            if(Spell.kind==Night::pierce && Link.who==C.Seat)C.Aim=Position(Link.b,.08f);
            else if(Spell.kind==Night::chain && Link.who<0)C.Nodes[C.Count++]=Position(Link.b,1.21f);
        }
    }
    else if(Spell.kind==Night::curse || Spell.kind==Night::freeze)
    {
        for(int I=0;I<Night::MaxDead && C.Count<8;++I)
        {
            const auto& Dead=Game.dead[I];
            if(Dead.hp>0 && (Dead.p-Event.b).length()<=Spell.radius)C.Victims[C.Count++]=I;
        }
    }
    if(SchoolCasts.Num()>=16)SchoolCasts.RemoveAt(0,1,EAllowShrinking::No);
    SchoolCasts.Add(C);
}

void PoseSchool(const Night::Simulation& Game,const FSchoolCast& C,float Visibility=1.f,bool bFlying=false)
{
    const float T=C.Time, P=C.Life>0?T/C.Life:0, R=C.Radius;
    const auto Kind=Game.spell(C.Slot,C.Seat).kind;
    const float Scale=C.bSeed?1.f:Ease(.18f+T*5)*Ease((1-P)*6)*Visibility;
    const bool bFollow=Kind==Night::ward || Kind==Night::haste;
    const FVector Base=bFollow?Position(Game.party[C.Seat].p,.08f+Game.player(C.Seat).jumpHeight):C.Start;
    const FVector Mid=Base+Up*94, Aim=C.Aim, Hit=Aim+Up*113, F=C.Forward, Side=Up^F;
    constexpr uint32 Ice=Lit|0x278bff,Sun=Lit|0xffb327,Coal=0x522633,Iron=0x343747;
    constexpr uint32 Bark=0x674130,Leaf=Lit|0x49a83b,Petal=Lit|0xff79a3,Ink=0x210f37,Ghost=Lit|0xa796ff;
    auto Gem=[&](FVector A,FVector Axis,float W,float H,uint32 Hue){
        SchoolPart(EShape::Shard,Hue,A,Axis,W*Scale/.58f,H*Scale/1.7f);
    };
    auto Rod=[&](FVector A,FVector B,float W,uint32 Hue){
        SchoolPart(EShape::Beam,Hue,A,B-A,W*Scale,float((B-A).Size())*.01f);
    };
    auto Halo=[&](FVector A,float Width,uint32 Hue,FVector Normal=Up){
        SchoolPart(EShape::Ring,Hue,A,Normal,Width*Scale*.01f,1);
    };
    auto Mix=[](FVector A,FVector B,float X){return A+(B-A)*X;};
    auto Phase=[&](int I,float Speed){return FMath::Frac(T*Speed+I*.618034f);};
    auto Ray=[&](float A){return F*FMath::Cos(A)+Side*FMath::Sin(A);};
    auto Flower=[&](FVector A,float W,uint32 Hue){
        for(int I=0;I<5;++I){
            const FVector D=Ray(I*1.256637f+T*.61f);
            Gem(A+D*W,D+Up*.35f,W*.6f,W,Hue);
        }
        Gem(A,Up,W*.61f,W*.78f,Star);
    };
    if(C.bSeed)
    {
        const FVector Pod=Mix(C.Hand,Hit,P)+Up*(101*P*(1-P));
        Gem(Pod,F+Up*(.36f-P),11,19,Star);
        Halo(Pod,14,Jade,F);
        for(int I=1;I<=4;++I){
            const float Q=FMath::Max(0.f,P-I*.087f);
            Gem(Mix(C.Hand,Hit,Q)+Up*(101*Q*(1-Q)),F,8-I,16-I,Leaf);
        }
        return;
    }
    switch(10*C.Hero+C.Slot)
    {
    case 1: // Glass Halo
        Halo(Mid+Up*121,57,Frost);
        for(int I=0;I<2;++I)Halo(Mid,125,I?Ice:Star,Up+Ray(T+PI*I)*.49f);
        for(int I=0;I<14;++I){
            const FVector D=Ray(T+I*.448799f);
            Gem(Mid+D*116-Up*41,D*.19f+Up,9,I%2?19:32,I%2?Frost:Ice);
        }
        break;
    case 2: case 22: case 35: // Cold Orbit, Briar Snare, Hush
        for(int I=0;I<FMath::Max(1,C.Count);++I)
        {
            if(C.Count && Game.dead[C.Victims[I]].hp<=0)continue;
            const FVector Foot=C.Count?Position(Game.dead[C.Victims[I]].p,.08f):Aim;
            for(int J=0;J<4;++J){
                const FVector D=Ray(J*PI*.5f+I);
                if(C.Hero==0)Gem(Foot+D*36+Up*55,Up+D*.25f,19,59+J*9,J%2?Ice:Frost);
                else if(C.Hero==2){
                    const FVector End=Foot+D*36+Up*(41+J*19);
                    Rod(Foot+(Up^D)*68,End,11,Bark);
                    Gem(End,D+Up,7,23,Leaf);
                }else Gem(Foot+D*41+Up*86,Up,6,86,Ghost);
            }
            if(C.Hero==3)Halo(Foot+Up*144,48,Violet);
        }
        break;
    case 3: case 37: // Constellation and Grave Choir
        for(int I=0;I<C.Count;++I){
            const float Q=Ease((T-I*(C.Hero?.155f:.115f))*9);
            if(Q<=0)continue;
            const FVector A=I?C.Nodes[I-1]:C.Hand,B=Mix(A,C.Nodes[I],Q);
            const FVector Bend=(A+B)*.5+Up*(21+10*FMath::Sin(T*15+I));
            Rod(A,Bend,4,C.Hero?Violet:Frost);
            Rod(Bend,B,4,C.Hero?Ghost:Ice);
            if(C.Hero){
                const FVector Face=B+Up*(61+18*FMath::Sin(I+T*7));
                Gem(Face,Up,28,43,Ink);
                for(int J:{-1,1})Gem(Face-F*17+Side*(J*9),Side,4,6,Ghost);
                Halo(Face,38,Violet,F);
            }else for(int J=0;J<4;++J)Gem(B,Side*FMath::Cos(J*PI/4)+Up*FMath::Sin(J*PI/4),7,39,Frost);
        }
        break;
    case 4: // Polar Night
        Halo(Aim+Up*438,R*.79f,Ice);
        for(int I=0;I<32;++I){
            const float Q=Phase(I,1.49f);
            const FVector A=Aim+Ray(I*2.4f)*(R*FMath::Sqrt((I+.5f)/32))+Up*(448*(1-Q));
            Gem(A,Up+Side*.18f,8,36,I%3?Frost:Ice);
        }
        break;
    case 5: case 15: // Skyfall and Hammerfall
    {
        const float Q=FMath::Min(1.f,T/Game.spell(C.Slot,C.Seat).duration);
        const FVector A=Aim+Up*(69+749*(1-Q*Q));
        if(Q<1){
            if(C.Hero){
                Rod(A,A+Up*211,22,Coal);
                Rod(A-Side*99,A+Side*99,64,Iron);
                for(int J:{-1,1})Halo(A+Side*(J*89),45,Flame,Side);
            }else{
                for(int I=0;I<4;++I)Gem(A,Side*FMath::Cos(I*PI/4+T*3)+Up*FMath::Sin(I*PI/4+T*3),28,131,Frost);
                for(int I=0;I<7;++I)Rod(A+Ray(I)*37,A+Up*303+Ray(I)*51,13,Ice);
            }
        }else{
            const float Wave=Ease((T-Game.spell(C.Slot,C.Seat).duration)*2);
            Halo(Aim+Up*14,R*Wave,C.Hero?Sun:Frost);
            for(int I=0;I<22;++I){
                const FVector D=Ray(I*2.4f);
                Gem(Aim+D*(R*Wave*(.28f+.027f*I))+Up*(26+137*FMath::Sin(Wave*PI)),D+Up,19,C.Hero?29:81,C.Hero?Flame:Ice);
            }
        }
        break;
    }
    case 6: case 34: // Lightyear and Night Ferry
        Rod(C.Hand,Hit,C.Hero?11:8,C.Hero?Ink:Frost);
        for(int I=0;I<15;++I){
            const float Q=Phase(I,1.4f), A=Q*23-T*11;
            const FVector D=Side*FMath::Sin(A)+Up*FMath::Cos(A);
            const FVector At=Mix(C.Hand,Hit,Q);
            if(C.Hero){
                for(int J:{-1,1})Gem(At+Side*(J*61),F,12,54,J<0?Violet:Ghost);
            }else Gem(At+D*39,F,10,68,Ice);
        }
        break;
    case 7: // Redshift
        for(int J:{-1,1})for(int I=0;I<10;++I){
            const float A=.91f-I*.185f+.23f*FMath::Sin(T*6);
            const FVector D=Side*(J*FMath::Cos(A))+Up*FMath::Sin(A)-F*.54;
            Gem(Mid+Side*(37*J)+Up*39+D*(75-I*3),D,11,64-I*3,I%3?Frost:Ice);
        }
        Halo(Base+Up*36,115,Ice,Up+Ray(T*5)*.22f);
        break;
    case 8: // Event Horizon
        for(int I=0;I<3;++I)Halo(Aim+Up*(I*9),R*(.13f+.66f*(1-Phase(I,2))),I?Ice:Frost);
        for(int I=0;I<42;++I){
            const float Q=Phase(I,.72f);
            const FVector D=Ray(I*2.0944f+Q*5+T*3);
            Gem(Aim+D*(R*(1-Q))+Up*(11+42*FMath::Sin(Q*PI)),(Up^D)-D*.38f,13,72,I%4?Ice:Frost);
        }
        break;
    case 9: // Daybreak
    {
        const FVector Head=Base+F*(bFirstPerson?272:131)-Side*154+Up*(218+10*FMath::Sin(T*5));
        const FVector Look=(Hit-Head).GetSafeNormal(),Across=(Up^Look).GetSafeNormal();
        const FVector Snout=Head+Look*102;
        const float Open=Ease((T-.18f)*6);
        const FVector Jaw=Snout-Up*(28+Open*(35+8*FMath::Sin(T*12)));
        Gem(Head,Look,69,99,0x397acd);
        Rod(Head,Snout+Look*38,53,0x7fbffa);
        Rod(Head-Up*18,Jaw+Look*29,34,0x438ec9);
        for(int J:{-1,1}){
            const FVector S=Across*J;
            const FVector Eye=Head+S*45+Up*27;
            Gem(Eye+Look*35,Look,11,18,Frost);
            Gem(Eye+Up*34-Look*48,Up*.59f-Look+S*.32f,23,93,Ice);
            for(int I=0;I<3;++I){
                Gem(Head+S*55-Look*41+Up*(21-I*24),S*.45f-Look+Up*(.6f-I*.41f),13,47,Frost);
                Gem(Snout+S*24-Up*24-Look*(I*18),Up,6,16,Frost);
            }
        }
        for(int I=0;I<23;++I){
            const float Q=Phase(I,1.95f)*Open;
            const FVector D=Across*FMath::Cos(I*2.4f)+Up*FMath::Sin(I*2.4f);
            Gem(Mix((Snout+Jaw)*.5,Hit,Q)+D*(Q*Q*114),Look,(13+Q*18)*Open,73*Open,I%4?Ice:Frost);
        }
        break;
    }
    case 11: case 16: case 27: // Backdraft, Magma Bloom and Gale Leaf
        for(int I=0;I<24;++I){
            const float Q=FMath::Min(1.f,P*1.3f-I*.012f+.12f);
            const FVector D=Ray(I*2.4f+(C.Hero==2?Q*1.5f:0));
            const FVector A=Base+D*(R*Q)+Up*(31+(C.Slot==6?253:93)*FMath::Sin(Q*PI));
            if(C.Slot==6){
                Gem(A,D+Up,21,34,Coal);
                Gem(A-Up*19,D,14,24,Flame);
            }else Gem(A,D+Up*(1-2*Q),C.Hero==2?17:12,61,C.Hero==2?(I%2?Leaf:Jade):(I%2?Sun:Flame));
        }
        Halo(Base+Up*42,R*Ease(P*1.23f),C.Hero==2?Leaf:Flame);
        break;
    case 12: // Kiln Breath
        for(int I=0;I<28;++I){
            const float Q=Phase(I,1.6f),A=Q*13+T*9+I*PI;
            const FVector D=Up*FMath::Cos(A)+Side*FMath::Sin(A);
            Gem(Mix(C.Hand,Mid+F*R,Q)+D*(Q*171),F,12+Q*26,91,I%3?Flame:Sun);
        }
        break;
    case 13: case 36: // Black Iron and False Moon
        for(int I=0;I<10;++I){
            const FVector D=Ray(I*.628319f+T*1.64f);
            const FVector A=Mid+D*117;
            if(C.Hero==1){
                Gem(A-Up*21,Up,38,69,Iron);
                Gem(A-Up*22+D*22,Up,8,31,Flame);
            }else Gem(A+Up*(26*FMath::Sin(I+T*3)),Up,13,38,Ghost);
        }
        if(C.Hero==3){
            Halo(Mid+Up*139,48,Ghost,F);
            Gem(Mid+Up*139+Side*14,Up,35,46,Ink);
        }
        Halo(Mid-Up*55,119,C.Hero==1?Sun:Violet);
        break;
    case 14: // Bell Toll
        for(int I=0;I<7;++I)Halo(Mid+Up*(232-I*18),41+I*I*1.4f,I==6?Sun:Gold);
        Gem(Mid+Up*101+Side*(49*FMath::Sin(T*10)),Up,22,34,Flame);
        for(int I=0;I<3;++I)Halo(Base+Up*(27+I*29),R*Phase(I,1.32f),I?Flame:Sun);
        break;
    case 17: case 26: case 33: // Brand, Rotbloom and Last Fare
        for(int I=0;I<FMath::Max(1,C.Count);++I){
            if(C.Count && Game.dead[C.Victims[I]].hp<=0)continue;
            const FVector Foot=C.Count?Position(Game.dead[C.Victims[I]].p,.08f):Aim;
            const FVector A=Foot+Up*(199+13*FMath::Sin(I+T*4));
            if(C.Hero==2)Flower(A,19,Petal);
            else{
                Halo(A,31,C.Hero==1?Flame:Violet,F);
                Gem(A,Up,11,26,C.Hero==1?Sun:Gold);
                if(C.Hero==1)for(int J:{-1,1})Rod(A,A+Side*(J*28)+Up*34,6,Flame);
                else Gem(A+Up*44,Up,19,33,Ink);
            }
        }
        break;
    case 18: // Ember Wake
        for(int I=0;I<26;++I){
            const FVector A=Aim+Ray(I*2.4f)*(R*FMath::Sqrt((I+.5f)/26));
            const float H=(1-Phase(I,2))*87;
            Gem(A,Up,34,18,Coal);
            Gem(A+Up*H,Up+F*.21f,13,H+14,I%2?Sun:Flame);
        }
        break;
    case 19: // Furnace Heart
    {
        const FVector Bird=Mix(Hit,C.Hand,Ease(P))+Up*(175*FMath::Sin(P*PI));
        Gem(Bird,F,41,87,Flame);
        Gem(Bird-F*58+Up*29,F,23,42,Sun);
        for(int J:{-1,1})for(int I=0;I<9;++I){
            const FVector D=Side*J+Up*(.65f*FMath::Sin(T*10)+I*.086f);
            Gem(Bird+D*(49+I*13)+F*27,D*.31f+F+Up*.35f,14,103-I*6,I%2?Sun:Flame);
        }
        for(int I=-2;I<=2;++I)Gem(Bird+F*111+Side*(I*31),F+Side*(I*.29f),13,102,Flame);
        break;
    }
    case 21: case 23: case 25: // Heartwood, Orchard and Sap Rising
        for(int I=0;I<6;++I){
            const FVector D=Ray(I*PI/3+(C.Slot==5?T*2:0));
            const FVector A=Base+D*(C.Slot==3?R*.76f:111);
            const FVector Top=A+Up*(C.Slot==3?227:75+53*FMath::Sin(T*3+I));
            if(C.Slot==3){
                Rod(A,Top,18,Bark);
                for(int J:{-1,1})Gem(Top+D*(J*26),D*J+Up,42,84,Leaf);
                Gem(Top-Up*31,Up,13,19,Star);
            }else if(C.Slot==1)Flower(Top,19,Petal);
            else{
                for(int J=0;J<3;++J)Gem(A+Up*(170*Phase(I+J,1.1f)),Up+D,12,39,J?Leaf:Jade);
            }
        }
        Halo(Base,R*(C.Slot==3?1:Ease(P*2)),Jade);
        break;
    case 24: // Seedburst
        for(int I=0;I<21;++I){
            const float Q=Ease((P-.1f)*1.2f);
            const FVector D=Ray(I*2.4f);
            Gem(Mix(C.Hand,Hit,Ease(P*10))+D*(R*Q)+Up*(91*FMath::Sin(Q*PI)-Q*86),D,11,36,I%2?Leaf:Star);
        }
        break;
    case 28: // Seed Sentry
    {
        const float Bloom=Ease(T/.61f),FlashPod=1-Ease((T-C.LastPod)/.16f);
        const float Rest=Ease((T-C.LastPod-.27f)*1.74f)*Bloom;
        const float Turn=Rest*.45f*FMath::Sin(T*1.31f);
        const FVector Facing=Ray(Turn),Across=Up^Facing;
        const float Breathe=Rest*FMath::Sin(2.8f*T);
        const FVector Crown=Aim+Up*(bFlying?5*Breathe:(51+110*Bloom+5*Breathe)*Visibility);
        if(bFlying){
            for(int J:{-1,1})for(int K=0;K<3;++K){
                const FVector Wing=Across*J+Up*(.43f*FMath::Sin(T*12)-K*.18f)-Facing*(.54f+K*.32f);
                Gem(Crown+Wing*(58-8*K),Wing,14,53-8*K,K?Leaf:Jade);
            }
        }else{
            Halo(Aim,102+3*Breathe,Leaf);
            // Three knotted roots support a green chitin shell. Branches keep
            // their original bearings when the seed flower turns to face a foe.
            for(int I=0;I<3;++I){
                const FVector D=Radial(2*PI*I/3);
                const FVector Knee=Aim+D*55+Up*66;
                Rod(Aim+Up*(107*Visibility),Knee,19,Bark);
                Rod(Knee,Aim+D*89,16,Bark);
                Gem(Knee,D+Up*(1+.14f*Breathe),17,34,Leaf);
                for(int J:{-1,1})Rod(Aim+D*83+Up*9,Aim+D*123+(Up^D)*(J*28),8,Bark);
            }
            Rod(Aim+Up*39,Crown,23,Bark);
        }
        Halo(Crown-Up*33,44,Gold);
        const FVector Shell=Crown-Facing*(11+12*FlashPod);
        Gem(Shell,Facing,52,68,0x195541);
        for(int J:{-1,1}){
            Gem(Shell+Across*(J*34),Facing+Up*.22f,25,53,0x459161);
            Gem(Shell+Across*(J*51),Facing,9,37,Gold);
            Gem(Shell+Across*(J*56),Up,7,12,Jade);
        }
        Gem(Shell+Up*39,Facing-Up*.24f,18,47,0x79a73b);
        // Layered seed husks open like an iris, with a brief pollen flare.
        const FVector Rim=Shell+Facing*104;
        Rod(Shell+Facing*23,Rim,27,0x355736);
        Halo(Rim-Facing*11,24,Gold,Facing);
        Halo(Rim,21,Jade,Facing);
        Gem(Rim,Facing,14+FlashPod*12,13+FlashPod*37,FlashPod>.2f?Star:Jade);
        for(int I=0;I<6;++I){
            const FVector D=Up*FMath::Cos(I*PI/3)+Across*FMath::Sin(I*PI/3);
            Gem(Rim+D*(19+13*FlashPod+3*Breathe)-Facing*21,Facing+D*(.22f+.45f*FlashPod),8,32,I%2?Leaf:0x4b8a53);
        }
        if(FlashPod>0)Halo(Rim+Facing*(63-FlashPod*53),48-23*FlashPod,Star,Facing);
        break;
    }
    case 29: // Old Growth
        for(int I=0;I<7;++I){
            FVector A=Aim;
            const float Pull=1-.77f*Phase(I,2);
            for(int J=1;J<6;++J){
                const FVector D=Ray(I*.897598f+J*.17f+.32f*FMath::Sin(T*7+J));
                const FVector B=Aim+D*(R*Pull*J*.2f)+Up*(39+39*FMath::Sin(T*6+J)+J*15);
                Rod(A,B,26-3*J,J%2?Leaf:Bark);
                if(J%2)Gem(B,Up+D*.2f,12,34,Jade);
                A=B;
            }
        }
        break;
    case 31: case 39: // Wraith Claw and Death Tide
    {
        const FVector D=Ray((Ease(P*1.28f)-.5f)*(C.Slot==9?1.65f:.89f));
        if(C.Slot==9){
            const FVector Guard=Mid+D*139;
            Rod(Mid,Guard,18,Gold);
            Rod(Guard-(Up^D)*88,Guard+(Up^D)*88,22,Violet);
            for(int I=0;I<12;++I){
                const FVector A=Guard+D*((R-139)*I/12)+(Up^D)*(I*I*.75f);
                Gem(A,D,69-4*I,132,Ink);
                Gem(A+(Up^D)*(55-3*I),D,14,87,Ghost);
            }
        }else for(int I=0;I<4;++I){
            const FVector A=Mid+D*191+Up*(I*31-34);
            const FVector B=A+D*(R*.52f)+(Up^D)*77;
            Rod(A,B,17,Ink);
            Gem(B,D-(Up^D)*.38f,15,113,Ghost);
        }
        break;
    }
    case 32: // Undertow
        for(int I=0;I<14;++I){
            const float Q=Phase(I,.9f);
            const FVector D=Ray(I*2.4f+T*2.7f);
            const FVector A=Aim+D*(R*(1-Q))+Up*(22+91*FMath::Sin(Q*PI));
            Rod(A,A-D*88,10,Ink);
            Gem(A,D,14,43,Violet);
        }
        break;
    case 38: // Eclipse
        for(int J:{-1,1}){
            const FVector D=Ray(T*.86f)*J,Across=Up^D;
            const FVector A=Aim+D*(R*.52f)+Up*(163+22*FMath::Sin(T*4+J));
            Gem(A,Up,71,147,Ink);
            Gem(A+Up*99,Up,52,64,0x542b77);
            for(int K:{-1,1}){
                const FVector S=Across*K;
                Gem(A+Up*154+S*47,Up+S*.41f,18,59,Violet);
                Gem(A+Up*106+S*19-D*34,S,6,12,Ghost);
                const FVector Elbow=A+S*116+Up*48;
                const FVector Claw=Elbow-D*(88+87*Ease(Phase(J+K+2,2)))-Up*79;
                Rod(A,Elbow,28,Ink);
                Rod(Elbow,Claw,21,Violet);
                for(int I=-1;I<=1;++I)Gem(Claw+S*(I*14),Up+D,8,43,Ghost);
            }
        }
        break;
    }
}

void AdvanceGroundSentries(const Night::Simulation& Game,float Dt)
{
    for(int Seat=0;Seat<2;++Seat)
    {
        auto& Plant=GroundSentries[Seat];
        if(const auto* Zone=Seat<Game.localPlayers?Game.activeSentry(Seat):nullptr)
        {
            const FVector Root=Position(Zone->p,.08f);
            if(!Plant.Slot || SentryFade[Seat]>0 || !(Plant.Aim-Root).IsNearlyZero())
            {
                Plant={};
                Plant.Seat=Seat;
                Plant.Hero=Game.party[Seat].type;
                Plant.Slot=Zone->slot;
                Plant.Start=Position(Game.party[Seat].p,.08f);
                Plant.Aim=Root;
                Plant.Hand=Root;
                Plant.Forward=Position(Game.party[Seat].dir).GetSafeNormal();
                if(Plant.Forward.IsNearlyZero())Plant.Forward=FVector(1,0,0);
            }
            SentryFade[Seat]=0;
        }
        else
        {
            if(!Plant.Slot)continue;
            SentryFade[Seat]+=Dt/.46f;
            if(SentryFade[Seat]>=1 || Seat>=Game.localPlayers || Game.party[Seat].type!=Plant.Hero)
            {
                Plant={};
                continue;
            }
        }
        PoseSchool(Game,Plant,1-Ease(SentryFade[Seat]));
        Plant.Time+=Dt;
    }
}

void AdvanceSchools(const Night::Simulation& Game,float Dt)
{
    AdvanceGroundSentries(Game,Dt);
    for(int I=SchoolCasts.Num()-1;I>=0;--I)
    {
        auto& C=SchoolCasts[I];
        if(C.Time>=C.Life || (Game.spell(C.Slot,C.Seat).kind==Night::ward && Game.party[C.Seat].shield<=0)){SchoolCasts.RemoveAt(I,1,EAllowShrinking::No);continue;}
        PoseSchool(Game,C);
        C.Time+=Dt;
    }
    TrimSchools();
}
