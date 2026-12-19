// Only the signed-in launcher can opt in. Never accept a party endpoint,
// arbitrary URL, browser cookie, or client-supplied owner flag here.
enum class EFeaturePost { Owner, Submit, Export };
struct FFeatureReply {
    EFeaturePost Operation;
    bool Ready=false;
    int Status=0;
    FString Body;
};
TSharedPtr<FFeatureReply> PendingIdea;
bool FeatureBusy()const{return PendingIdea&&PendingIdea->Operation!=EFeaturePost::Owner;}
void FeaturePost(EFeaturePost Operation,const FString& Body=FString()){
    if(FeatureBusy()||!FeatureHosted)return;
    const FString Ticket=NativeTicket();
    if(Ticket.IsEmpty()){Note=TEXT("Sign in again to use the launcher.");return;}
    const FString Origin=TEXT("http://127.0.0.1:8427");
    const TCHAR* Route=Operation==EFeaturePost::Owner?TEXT("/features/owner"):
        Operation==EFeaturePost::Submit?TEXT("/features"):TEXT("/features/export");
    auto Http=FHttpModule::Get().CreateRequest();
    Http->SetURL(Origin+Route);
    Http->SetVerb(TEXT("POST"));
    Http->SetHeader(TEXT("Origin"),Origin);
    Http->SetHeader(TEXT("X-Nightward-Native"),Ticket);
    Http->SetHeader(TEXT("Content-Type"),TEXT("application/json"));
    Http->SetContentAsString(Body);
    Http->SetTimeout(15);
    auto Reply=MakeShared<FFeatureReply>();
    Reply->Operation=Operation;PendingIdea=Reply;
    if(Operation!=EFeaturePost::Owner)Note=Operation==EFeaturePost::Submit?TEXT("Sending…"):TEXT("Exporting…");
    // Game-thread callbacks can outlive the menu and even FExpedition.
    // Keep only the response, never a raw pointer to the game.
    Http->OnProcessRequestComplete().BindLambda([Reply](FHttpRequestPtr,FHttpResponsePtr Response,bool OK){
        if(OK&&Response.IsValid()){
            Reply->Status=Response->GetResponseCode();
            if(Reply->Status==200&&Response->GetContent().Num()<=32*1024*1024)
                Reply->Body=Response->GetContentAsString();
            else if(Reply->Status==200)Reply->Status=413;
        }
        Reply->Ready=true;
    });
    if(!Http->ProcessRequest())Reply->Ready=true;
}
void BeginFeatureSession(){
    if(FeatureBusy()){
        Note=PendingIdea->Operation==EFeaturePost::Submit?TEXT("Sending…"):TEXT("Exporting…");return;
    }
    FeatureOwner=false;
    FeatureHosted=!QA()&&!NativeTicket().IsEmpty();
    if(FeatureHosted)FeaturePost(EFeaturePost::Owner);
}
void CheckFeatureReply(){
    if(!PendingIdea||!PendingIdea->Ready)return;
    const auto Reply=MoveTemp(PendingIdea);
    if(Reply->Operation==EFeaturePost::Owner){
        TSharedPtr<FJsonObject> Data;
        bool Owner=false;
        if(Reply->Status!=200){
            FeatureHosted=false;
            Note=TEXT("Launcher offline. Requests will save on this Mac.");
        }
        FeatureOwner=Reply->Status==200&&FJsonSerializer::Deserialize(TJsonReaderFactory<>::Create(Reply->Body),Data)&&
            Data.IsValid()&&Data->TryGetBoolField(TEXT("owner"),Owner)&&Owner;
    }else if(Reply->Operation==EFeaturePost::Export){
        if(Reply->Status==403)FeatureOwner=false;
        IdeaExported(Reply->Status==200&&FFeatureStore::OwnerExport(Reply->Body));
    }else{
        if(Reply->Status==201)IdeaSaved();
        else Note=Reply->Status==429?TEXT("Too many requests. Wait a moment and try again."):
            TEXT("Request unsent. Check the signed-in launcher and try again.");
        if(!FeatureOwner)FeaturePost(EFeaturePost::Owner);
    }
}
