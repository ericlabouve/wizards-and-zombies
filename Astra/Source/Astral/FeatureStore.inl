// Keep individual saves separate from the export. A second export cannot
// accidentally import itself or include a previous hosted owner's archive.
struct FFeatureStore {
    using FItems=TArray<TSharedPtr<FJsonValue>>;
    static FItems Strings(const TArray<FString>& Names){
        FItems Result;
        for(const auto& Name:Names)Result.Add(MakeShared<FJsonValueString>(Name));
        return Result;
    }
    static FString Folder(){return FPaths::ProjectSavedDir()/TEXT("FeatureRequests");}
    static TSharedRef<FJsonObject> Item(const FString& Draft,const FFeatureFields& Fields){
        TArray<FString> Wizards,Levels;
        for(int I=0;I<4;I++)if(Fields.Wizard[I])Wizards.Add(Fields.Wizards[I]);
        for(int I=0;I<8;I++)if(Fields.Visible(I)&&Fields.Level[I])Levels.Add(Fields.Levels[I]);
        auto Data=MakeShared<FJsonObject>();
        Data->SetStringField(TEXT("at"),FDateTime::UtcNow().ToIso8601());
        Data->SetStringField(TEXT("idea"),Draft.TrimStartAndEnd());
        Data->SetStringField(TEXT("mode"),Fields.Modes[Fields.Mode]);
        Data->SetArrayField(TEXT("wizards"),Strings(Wizards));
        Data->SetArrayField(TEXT("levels"),Strings(Levels));
        return Data;
    }
    static bool Write(const FString& File,const FString& Body){
        auto& Files=IFileManager::Get();
        const FString Tmp=File+FGuid::NewGuid().ToString()+TEXT(".tmp");
        if(Files.MakeDirectory(*FPaths::GetPath(File),true)&&
           FFileHelper::SaveStringToFile(Body,*Tmp,FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM)&&
           Files.Move(*File,*Tmp))return true;
        Files.Delete(*Tmp);return false;
    }
    static bool Save(const FString& Body){
        return Write(Folder()/(FGuid::NewGuid().ToString()+TEXT(".json")),Body);
    }
    static bool Legacy(const FString& Body,FItems& Items){
        // Previous native .txt format was UTC, one slash-separated tag line,
        // a blank line, then the idea. Preserve even the old Online Party tag.
        FString At,Tail,Tags,Draft;
        TArray<FString> Parts,Wizards,Levels;
        if(!Body.Split(TEXT("\n"),&At,&Tail)||!Tail.Split(TEXT("\n\n"),&Tags,&Draft)||
           Tags.ParseIntoArray(Parts,TEXT(" / "),false)!=3)return false;
        if(Parts[1]!=TEXT("Any wizard"))Wizards.Add(Parts[1]);
        if(Parts[2]!=TEXT("Any ground"))Levels.Add(Parts[2]==TEXT("The Drowned Orrery")?TEXT("Astra's World"):Parts[2]);
        auto Data=MakeShared<FJsonObject>();
        Data->SetStringField(TEXT("at"),At);
        Data->SetStringField(TEXT("idea"),Draft.TrimStartAndEnd());
        Data->SetStringField(TEXT("mode"),Parts[0]==TEXT("Any mode")?FString():Parts[0]);
        Data->SetArrayField(TEXT("wizards"),Strings(Wizards));
        Data->SetArrayField(TEXT("levels"),Strings(Levels));
        Items.Add(MakeShared<FJsonValueObject>(Data));return true;
    }
    static bool ReadItem(const FString& Body,FItems& Items){
        TSharedPtr<FJsonObject> Data;
        TArray<FString> Levels,Wizards;
        FString At,Draft,Mode;
        if(!FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Body),Data)||!Data.IsValid()||
           !Data->TryGetStringField(TEXT("at"),At)||!Data->TryGetStringField(TEXT("idea"),Draft)||
           !Data->TryGetStringField(TEXT("mode"),Mode)||!Data->TryGetStringArrayField(TEXT("levels"),Levels)||
           !Data->TryGetStringArrayField(TEXT("wizards"),Wizards))return false;
        for(auto& Name:Levels)if(Name==TEXT("The Drowned Orrery"))Name=TEXT("Astra's World");
        Data->SetArrayField(TEXT("levels"),Strings(Levels));
        Items.Add(MakeShared<FJsonValueObject>(Data));return true;
    }
    static bool Export(const FItems& Items){
        FString Body;
        return FJsonSerializer::Serialize(Items,TJsonWriterFactory<>::Create(&Body))&&
            Write(FPaths::ProjectSavedDir()/TEXT("nightward-requests.json"),Body);
    }
    static bool LocalExport(){
        FItems Items;
        TArray<FString> Names;
        IFileManager::Get().FindFiles(Names,*(Folder()/TEXT("*")),true,false);
        for(const auto& Name:Names){
            const bool Old=Name.EndsWith(TEXT(".txt"));
            FGuid Id;
            if((!Old&&!Name.EndsWith(TEXT(".json")))||!FGuid::ParseExact(FPaths::GetBaseFilename(Name),EGuidFormats::Digits,Id))continue;
            FString Body;
            if(!FFileHelper::LoadFileToString(Body,*(Folder()/Name))||
               !(Old?Legacy(Body,Items):ReadItem(Body,Items)))return false;
        }
        Items.Sort([](const auto& A,const auto& B){
            return A->AsObject()->GetStringField(TEXT("at"))<B->AsObject()->GetStringField(TEXT("at"));
        });
        return Export(Items);
    }
    static bool OwnerExport(const FString& NDJson){
        TArray<FString> Lines;
        NDJson.ParseIntoArrayLines(Lines);
        FItems Items;
        for(const auto& Line:Lines)if(!ReadItem(Line,Items))return false;
        return Export(Items);
    }
};
