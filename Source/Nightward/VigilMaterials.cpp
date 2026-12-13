#include "VigilScene.h"

#if WITH_EDITOR
#include "AssetRegistry/AssetRegistryModule.h"
#include "Engine/Texture2D.h"
#include "HAL/FileManager.h"
#include "ImageCore.h"
#include "ImageUtils.h"
#include "MaterialEditingLibrary.h"
#include "Materials/Material.h"
#include "Materials/MaterialExpressionConstant3Vector.h"
#include "Materials/MaterialExpressionCustom.h"
#include "Materials/MaterialExpressionLinearInterpolate.h"
#include "Materials/MaterialExpressionMultiply.h"
#include "Materials/MaterialExpressionScalarParameter.h"
#include "Materials/MaterialExpressionTextureSampleParameter2D.h"
#include "Materials/MaterialExpressionVectorParameter.h"
#include "Materials/MaterialExpressionVertexColor.h"
#include "Misc/PackageName.h"
#include "Misc/Paths.h"
#include "UObject/Package.h"
#include "UObject/SavePackage.h"

namespace
{
template<class T>
T* Node(UMaterial* Material, int X, int Y)
{
    return CastChecked<T>(UMaterialEditingLibrary::CreateMaterialExpression(Material, T::StaticClass(), X, Y));
}

UMaterialExpressionScalarParameter* Scalar(UMaterial* Material, FName Name, float Default, int X, int Y)
{
    auto* N = Node<UMaterialExpressionScalarParameter>(Material, X, Y);
    N->ParameterName = Name;
    N->DefaultValue = Default;
    return N;
}

UTexture2D* NeutralTexture(bool bNormal, bool bPacked = false)
{
    const FString Name = bPacked ? TEXT("T_FlatActorSurface") : bNormal ? TEXT("T_FlatNormal") : TEXT("T_NeutralWhite");
    const FString Path = TEXT("/Game/NightwardMaterials/") + Name;
    const FString File = FPackageName::LongPackageNameToFilename(Path, FPackageName::GetAssetPackageExtension());
    if (IFileManager::Get().FileExists(*File))
        if (auto* Existing = LoadObject<UTexture2D>(nullptr, *(Path + TEXT(".") + Name))) return Existing;
    UPackage* Pkg = CreatePackage(*Path);
    auto* Tex = NewObject<UTexture2D>(Pkg, *Name, RF_Standalone | RF_Public);
    const FColor Pixel = bPacked ? FColor(128,128,44,255) : bNormal ? FColor(128,128,255,255) : FColor::White;
    const FColor Tile[] = {Pixel, Pixel, Pixel, Pixel};
    Tex->Source.Init(2,2,1,1,TSF_BGRA8,reinterpret_cast<const uint8*>(Tile));
    Tex->SRGB = !bNormal && !bPacked;
    Tex->CompressionSettings = bPacked ? TC_BC7 : bNormal ? TC_Normalmap : TC_Default;
    Tex->PostEditChange();
    FAssetRegistryModule::AssetCreated(Tex);
    Pkg->MarkPackageDirty();
    FSavePackageArgs Args;
    Args.TopLevelFlags = RF_Public | RF_Standalone;
    UPackage::SavePackage(Pkg, Tex, *File, Args);
    return Tex;
}

void BuildSurfaceMaterial(const FString& Name, bool bPanorama, bool bPackedActor = false)
{
    const FString Path = TEXT("/Game/NightwardMaterials/") + Name;
    const FString File = FPackageName::LongPackageNameToFilename(Path, FPackageName::GetAssetPackageExtension());
    if (IFileManager::Get().FileExists(*File)) return;
    IFileManager::Get().MakeDirectory(*FPaths::GetPath(File), true);
    UPackage* Package = CreatePackage(*Path);
    auto* M = NewObject<UMaterial>(Package, *Name, RF_Public | RF_Standalone);
    auto* Image = Node<UMaterialExpressionTextureSampleParameter2D>(M, -650, 0);
    Image->ParameterName = TEXT("BaseMap");
    Image->Texture = NeutralTexture(false);
    Image->SamplerType = SAMPLERTYPE_Color;
    auto* Tint = Node<UMaterialExpressionVectorParameter>(M, -650, 160);
    Tint->ParameterName = TEXT("Color");
    Tint->DefaultValue = FLinearColor::White;
    auto* Albedo = Node<UMaterialExpressionMultiply>(M, -400, 0);
    Albedo->A.Connect(0, Image);
    Albedo->B.Connect(0, Tint);
    if (bPanorama)
    {
        M->SetShadingModel(MSM_Unlit);
        M->TwoSided = true;
        UMaterialEditingLibrary::ConnectMaterialProperty(Albedo, TEXT(""), MP_EmissiveColor);
    }
    else
    {
        if (Name.EndsWith(TEXT("Leaves")))
        {
            M->BlendMode = BLEND_Masked;
            M->TwoSided = true;
            M->OpacityMaskClipValue = .32f;
            UMaterialEditingLibrary::ConnectMaterialProperty(Image, TEXT("A"), MP_OpacityMask);
        }
        // A compact character mesh can carry its entire tint palette in vertices.
        auto* Vertex = Node<UMaterialExpressionVertexColor>(M, -390, 160);
        auto* Paint = Node<UMaterialExpressionMultiply>(M, -160, 0);
        Paint->A.Connect(0, Albedo);
        Paint->B.Connect(0, Vertex);
        UMaterialEditingLibrary::ConnectMaterialProperty(Paint, TEXT(""), MP_BaseColor);
        auto* Glow = Node<UMaterialExpressionMultiply>(M, 10, 130);
        Glow->A.Connect(0, Paint);
        Glow->B.Connect(0, Scalar(M, TEXT("Glow"), 0, -180, 300));
        UMaterialEditingLibrary::ConnectMaterialProperty(Glow, TEXT(""), MP_EmissiveColor);
        UMaterialEditingLibrary::ConnectMaterialProperty(Scalar(M, TEXT("Metallic"), 0, 10, 420), TEXT(""), MP_Metallic);
        auto* Normal = Node<UMaterialExpressionTextureSampleParameter2D>(M, -650, 440);
        auto* Amount = Scalar(M, TEXT("NormalAmount"), 0, -628, 740);
        if (bPackedActor)
        {
            // A single sample carries tangent X/Y and the costume gloss.
            // Reconstruct Z and convert the OpenGL tangent Y to Unreal here.
            Normal->ParameterName = TEXT("ActorSurface");
            Normal->Texture = NeutralTexture(false, true);
            Normal->SamplerType = SAMPLERTYPE_LinearColor;
            auto* Relief = Node<UMaterialExpressionCustom>(M, -175, 550);
            Relief->Description = TEXT("Unpack actor surface relief");
            Relief->OutputType = CMOT_Float3;
            Relief->Inputs.SetNum(2);
            Relief->Inputs[0].InputName = TEXT("Atlas");
            Relief->Inputs[0].Input.Connect(0, Normal);
            Relief->Inputs[1].InputName = TEXT("Amount");
            Relief->Inputs[1].Input.Connect(0, Amount);
            Relief->Code = TEXT("float2 n = (Atlas.rg - .5) * float2(2,-2) * Amount; return normalize(float3(n, sqrt(max(.015, 1-dot(n,n)))));");
            UMaterialEditingLibrary::ConnectMaterialProperty(Relief, TEXT(""), MP_Normal);
            auto* Finish = Node<UMaterialExpressionLinearInterpolate>(M, -175, 300);
            Finish->ConstA = .91f;
            Finish->ConstB = .22f;
            Finish->Alpha.Connect(3, Normal);  // B is the authored gloss
            UMaterialEditingLibrary::ConnectMaterialProperty(Finish, TEXT(""), MP_Roughness);
        }
        else
        {
            UMaterialEditingLibrary::ConnectMaterialProperty(Scalar(M, TEXT("Roughness"), .78f, 10, 290), TEXT(""), MP_Roughness);
            Normal->ParameterName = TEXT("NormalMap");
            Normal->Texture = NeutralTexture(true);
            Normal->SamplerType = SAMPLERTYPE_Normal;
            auto* Flat = Node<UMaterialExpressionConstant3Vector>(M, -635, 615);
            Flat->Constant = FLinearColor(0, 0, 1);
            auto* Mix = Node<UMaterialExpressionLinearInterpolate>(M, -175, 550);
            Mix->A.Connect(0, Flat);
            Mix->B.Connect(0, Normal);
            Mix->Alpha.Connect(0, Amount);
            UMaterialEditingLibrary::ConnectMaterialProperty(Mix, TEXT(""), MP_Normal);
        }
    }
    M->PostEditChange();
    FAssetRegistryModule::AssetCreated(M);
    Package->MarkPackageDirty();
    FSavePackageArgs Args;
    Args.TopLevelFlags = RF_Public | RF_Standalone;
    if (!UPackage::SavePackage(Package, M, *File, Args))
        UE_LOG(LogTemp, Error, TEXT("Could not save Nightward material %s"), *File);
}

// The browser uses B for fire showing between the scutes. Keep it in A
// and bake the four different surface finishes into the native gloss lane.
uint8 DragonGloss(int32 X, int32 Y, int32 Width, int32 Height, const FColor& Sample)
{
    const float Slope = FMath::Min(1.f, (FMath::Abs(int32(Sample.R) - 128) + FMath::Abs(int32(Sample.G) - 128)) / 88.f);
    const bool bUpper = Y < Height / 2;
    const bool bLeft = X < Width / 2;
    const float Gap = Sample.B / 255.f;
    const float Gloss = bUpper
        ? (bLeft ? .58f + .07f * Slope - .44f * Gap : .58f + .12f * Slope)
        : (bLeft ? .32f + .12f * Slope : .22f);
    return static_cast<uint8>(FMath::RoundToInt(255.f * Gloss));
}

void ImportImages(const FString& Directory, const FString& Pattern)
{
    auto& Files = IFileManager::Get();
    TArray<FString> Names;
    Files.FindFiles(Names, *(Directory / Pattern), true, false);
    for (const FString& Name : Names)
    {
        const FString Source = Directory / Name;
        const FString Stem = FPaths::GetBaseFilename(Name).Replace(TEXT("-"), TEXT("_"));
        const bool bNormal = Stem.EndsWith(TEXT("_normal"));
        const bool bDragonSurface = Stem == TEXT("dragon_normal");
        const bool bPackedActor = bDragonSurface || (bNormal && (Stem.StartsWith(TEXT("actor")) || Stem == TEXT("aster_normal")));
        // Dedicated names allow an already cooked project to keep using its
        // legacy BC5 maps until the new material and all surfaces are present.
        const FString AssetName = TEXT("T_") + (bPackedActor ? Stem.LeftChop(7) + TEXT("_surface") : Stem);
        const FString Path = TEXT("/Game/NightwardMaterials/") + AssetName;
        const FString File = FPackageName::LongPackageNameToFilename(Path, FPackageName::GetAssetPackageExtension());
        if (Files.FileExists(*File) && Files.GetTimeStamp(*File) >= Files.GetTimeStamp(*Source)) continue;
        FImage Pixels;
        if (!FImageUtils::LoadImage(*Source, Pixels)) continue;
        // Keep the original channel bytes of tangent-space normal maps.
        Pixels.ChangeFormat(ERawImageFormat::BGRA8, Pixels.GammaSpace);
        if (bDragonSurface)
        {
            FColor* Texels = reinterpret_cast<FColor*>(Pixels.RawData.GetData());
            for (int32 Y = 0; Y < Pixels.SizeY; ++Y)
                for (int32 X = 0; X < Pixels.SizeX; ++X)
                {
                    FColor& Texel = Texels[int64(Y) * Pixels.SizeX + X];
                    Texel.A = Texel.B;
                    Texel.B = DragonGloss(X, Y, Pixels.SizeX, Pixels.SizeY, Texel);
                }
        }
        UPackage* Package = CreatePackage(*Path);
        Package->FullyLoad();
        UTexture2D* Texture = FindObject<UTexture2D>(Package, *AssetName);
        const bool bNew = !Texture;
        if (bNew) Texture = NewObject<UTexture2D>(Package, *AssetName, RF_Standalone | RF_Public);
        Texture->PreEditChange(nullptr);
        Texture->Source.Init(Pixels.SizeX, Pixels.SizeY, 1, 1, TSF_BGRA8, Pixels.RawData.GetData());
        Texture->SRGB = !bNormal;
        Texture->CompressionSettings = bPackedActor ? TC_BC7 : bNormal ? TC_Normalmap : TC_Default;
        Texture->bFlipGreenChannel = bNormal && !bPackedActor;
        const bool bAster = Stem == TEXT("aster") || Stem == TEXT("aster_normal");
        const bool bCharacter = bDragonSurface || bAster || Stem.StartsWith(TEXT("actor")) || Stem == TEXT("dragon") || Stem == TEXT("centaur");
        Texture->LODGroup = bDragonSurface ? TEXTUREGROUP_Character : bNormal ? TEXTUREGROUP_WorldNormalMap : bCharacter ? TEXTUREGROUP_Character : TEXTUREGROUP_World;
        if (bCharacter && (!FMath::IsPowerOfTwo(Pixels.SizeX) || !FMath::IsPowerOfTwo(Pixels.SizeY)))
        {
            // Stretch the complete atlas together to preserve its UV islands while
            // allowing a full mip chain for distant figures in a cooked build.
            Texture->PowerOfTwoMode = ETexturePowerOfTwoSetting::StretchToPowerOfTwo;
            Texture->MipGenSettings = TMGS_FromTextureGroup;
        }
        Texture->PostEditChange();
        if (bNew) FAssetRegistryModule::AssetCreated(Texture);
        Package->MarkPackageDirty();
        FSavePackageArgs Args;
        Args.TopLevelFlags = RF_Public | RF_Standalone;
        if (!UPackage::SavePackage(Package, Texture, *File, Args))
            UE_LOG(LogTemp, Error, TEXT("Could not save Nightward texture %s"), *Source);
    }
}
}

void FVigilScene::PrepareMaterials()
{
    BuildSurfaceMaterial(TEXT("M_VigilSurface"), false);
    BuildSurfaceMaterial(TEXT("M_VigilActor"), false, true);
    BuildSurfaceMaterial(TEXT("M_VigilHorizon"), true);
    BuildSurfaceMaterial(TEXT("M_VigilLeaves"), false);
    const FString Data = FPaths::ProjectContentDir() / TEXT("Data");
    ImportImages(Data / TEXT("Scenery"), TEXT("*.jpg"));
    ImportImages(Data / TEXT("Scenery"), TEXT("*.png"));
    ImportImages(Data, TEXT("actor*.jpg"));
    ImportImages(Data, TEXT("grasp_skin*.jpg"));
    ImportImages(Data, TEXT("dragon.jpg"));
    ImportImages(Data, TEXT("dragon_normal.jpg"));
    ImportImages(Data, TEXT("centaur.jpg"));
    ImportImages(Data, TEXT("aster*.jpg"));
}
#endif
