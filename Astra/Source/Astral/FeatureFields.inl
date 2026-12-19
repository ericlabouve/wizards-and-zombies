// Same order and wire labels as Server/requests.mjs. The empty mode permits
// both groups. Switching modes drops tags that the user can no longer see.
struct FFeatureFields {
    static constexpr int Limit=2500;
    static constexpr const TCHAR* Modes[]={TEXT(""),TEXT("Endless Survival"),TEXT("Adventure")};
    static constexpr const TCHAR* Wizards[]={TEXT("Elara"),TEXT("Orren"),TEXT("Ivara"),TEXT("Sable")};
    static constexpr const TCHAR* Levels[]={
        TEXT("Vesper Abbey"),TEXT("Mount Pyre"),TEXT("Cursed Elvin Forest"),TEXT("Astra's World"),
        TEXT("1 · The Drowned Reliquary"),TEXT("2 · Stormflight"),TEXT("3 · The Last Draw"),TEXT("4 · Beyond the Veil")
    };
    int Mode=0;
    bool Wizard[4]{},Level[8]{};
    bool Visible(int Index)const{return !Mode||Mode==1+Index/4;}
    void SelectMode(int Index){
        Mode=Index;
        for(int I=0;I<8;I++)if(!Visible(I))Level[I]=false;
    }

    // TCHAR on Mac and the web textarea both count UTF-16 code units.
    static bool High(TCHAR Ch){return Ch>=0xd800&&Ch<=0xdbff;}
    static bool Low(TCHAR Ch){return Ch>=0xdc00&&Ch<=0xdfff;}
    static int Previous(const TCHAR* Line,int Pos){
        return Pos<=0?0:Pos-(Pos>=2&&Low(Line[Pos-1])&&High(Line[Pos-2])?2:1);
    }
    static int Next(const TCHAR* Line,int Pos,int Length){
        return Pos>=Length?Length:Pos+(Pos+1<Length&&High(Line[Pos])&&Low(Line[Pos+1])?2:1);
    }
    static int EndOfRow(const TCHAR* Line,int Start,int Length){
        int End=Start;
        while(End<Length&&End-Start<76&&Line[End]!='\n')End=Next(Line,End,Length);
        return End;
    }
};
