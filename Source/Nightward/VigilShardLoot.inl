// Rebuild only the changed pages of loot. Uniform page movement gives the
// shards a gentle hover without individual actors or per-shard tick functions.
    static constexpr int ShardPages=Night::Simulation::MaxShardPiles/Night::Simulation::ShardPageSize;
    FMesh* LootPage[2][ShardPages]={};
    uint32 SeenLootPage[2][ShardPages]={};
    bool bSharedLoot=false;
    // Reuse one smooth sphere for every mana pickup in the page.
    static const FSection& ManaOrb()
    {
        static const FSection Sphere=[]{
            FSection S;
            constexpr int Sides=10, Bands=6;
            for(int Row=0;Row<=Bands;++Row){
                const float Lat=PI*(float(Row)/Bands-.5f);
                for(int Col=0;Col<Sides;++Col){
                    const float Angle=2.f*PI*Col/Sides;
                    const FVector N=Radial(Angle)*FMath::Cos(Lat)+Up*FMath::Sin(Lat);
                    S.Points.Add(N*8.5f);S.Normals.Add(N);
                    S.UV.Add(FVector2D(float(Col)/Sides,float(Row)/Bands));
                    S.Tangents.Add(FProcMeshTangent(Radial(Angle+PI*.5f),false));
                    if(!Row)continue;
                    const int A=(Row-1)*Sides+Col,B=(Row-1)*Sides+(Col+1)%Sides;
                    if(Row>1)S.Indices.Append({A,A+Sides,B});
                    if(Row<Bands)S.Indices.Append({B,A+Sides,B+Sides});
                }
            }
            return S;
        }();
        return Sphere;
    }
    void DrawShardLoot(const Night::Simulation& Game)
    {
        const bool Shared=Game.localPlayers==2 && Game.sharedCamera;
        const bool ViewChanged=bSharedLoot!=Shared;
        bSharedLoot=Shared;
        for(int Seat=0;Seat<Game.localPlayers;++Seat)
        for(int Page=0;Page<ShardPages;++Page)
        {
            FMesh*& Mesh=LootPage[Seat][Page];
            const int First=Page*Night::Simulation::ShardPageSize;
            if(First>=Game.shardPileCount || (Seat==1 && Shared))
            {
                if(Mesh)Mesh->SetVisibility(false);
                SeenLootPage[Seat][Page]=0;
                continue;
            }
            if(ViewChanged || !Mesh || SeenLootPage[Seat][Page]!=Game.shardPageRevision[Page])
            {
                SeenLootPage[Seat][Page]=Game.shardPageRevision[Page];
                FGeometry Geometry;
                const int End=FMath::Min(First+Night::Simulation::ShardPageSize,Game.shardPileCount);
                for(int Index=First;Index<End;++Index)
                {
                    const auto& Pile=Game.shardPiles[Index];
                    const auto Mask=Shared?(Pile.mask|Pile.secondMask):Seat?Pile.secondMask:Pile.mask;
                    const auto Orbs=Shared?(Pile.orbMask|Pile.secondOrbMask):Seat?Pile.secondOrbMask:Pile.orbMask;
                    if(Orbs){
                        auto& Section=Geometry.Sections.FindOrAdd(Lit|0x285aff);
                        for(int J=0;J<12;++J)if(Orbs&(1u<<J))
                            Section.AppendTranslated(ManaOrb(),Position(Pile.p+Night::Simulation::OrbOffsets[J],.30f));
                    }
                    for(int J=0;J<12;++J)if(Mask&(1u<<J))
                    {
                        const FVector P=Position(Pile.p+Night::Simulation::ShardOffsets[J],.215f);
                        Geometry.Rod(P-Up*12,P,0,6.8f,Lit|0x159cae,5);
                        Geometry.Rod(P,P+Up*8+FVector(1.6f,0,0),6.8f,0,Lit|0x52efc5,5);
                    }
                }
                if(!Mesh){
                    Mesh=MeshAt(Geometry,FVector::ZeroVector);
                    SetHiddenFor(Viewers[1-Seat].Get(),Mesh,true);
                }
                else {Mesh->ClearAllMeshSections();Fill(Mesh,Geometry);}
                Mesh->SetVisibility(true);
            }
            Mesh->SetRelativeLocation(Up*(3.f*FMath::Sin(Game.age*2.08f+Page*.9f)));
        }
    }
