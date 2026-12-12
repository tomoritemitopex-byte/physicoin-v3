module BoardTypes exposing (..)

import Dict exposing (Dict)
import Http
import Json.Decode as Decode
import Json.Encode as Encode
import Time



-- CONSTANTS


buildingCodes : List String
buildingCodes =
    [ "ANAT", "PHYSIOL", "BIOCHEM", "MBBS", "PHARM", "COMM MED", "NURS", "BMLS" ]


buildingIds : List String
buildingIds =
    [ "anat", "phys", "biochem", "mbbs", "pharm", "commed", "nursing", "lab" ]


buildingLabel : String -> String
buildingLabel id =
    case id of
        "anat" ->
            "ANAT"

        "phys" ->
            "PHYSIOL"

        "biochem" ->
            "BIOCHEM"

        "mbbs" ->
            "MBBS"

        "pharm" ->
            "PHARM"

        "commed" ->
            "COMM MED"

        "nursing" ->
            "NURS"

        "lab" ->
            "BMLS"

        other ->
            other


type alias Hall =
    { code : String, label : String, icon : String }


halls : List Hall
halls =
    [ { code = "ANAT", label = "Anatomy", icon = "🦴" }
    , { code = "PHYSIOL", label = "Physiology", icon = "❤️" }
    , { code = "BIOCHEM", label = "Biochemistry", icon = "🧪" }
    , { code = "MBBS", label = "Medicine & Surgery", icon = "🩺" }
    , { code = "PHARM", label = "Pharmacology", icon = "💊" }
    , { code = "COMM MED", label = "Community Medicine", icon = "🏥" }
    ]


periods : List String
periods =
    [ "08:00", "10:00", "12:00", "14:00", "16:00", "18:00" ]



-- DATA


type alias Slip =
    { id : String
    , title : String
    , venue : String
    , eventDate : String
    , eventTime : String
    , status : String
    , severity : Maybe String
    , scopeType : Maybe String
    , scopeValue : Maybe String
    }


type alias SlipBase =
    { id : String
    , title : String
    , venue : String
    , eventDate : String
    , eventTime : String
    , status : String
    , scopeType : Maybe String
    , scopeValue : Maybe String
    }


type alias CurrentRound =
    { round : Int
    , endsInSecs : Int
    , reward : String
    , leader : Maybe LeaderTicket
    , status : String
    , latticeOrder : Int
    , difficulty : Int
    , prevHash : String
    }


type alias LeaderTicket =
    { score : Int, ticket : String }


type alias BlockRow =
    { number : Int
    , status : String
    , winningScore : Maybe Int
    , winningTicket : Maybe String
    , winner : Maybe String
    , txCount : Maybe Int
    , txRoot : Maybe String
    , prevHash : Maybe String
    }


type alias ScheduleCell =
    { row : Int, col : Int, hall : String, period : String }


type alias Schedule =
    { version : Maybe Int
    , latticeOrder : Maybe Int
    , score : Maybe Int
    , winner : Maybe String
    , ticket : Maybe String
    , cells : List ScheduleCell
    }


type alias Leader =
    { nickname : String, wins : Int, earned : String, bestScore : Int }


type alias AliasRow =
    { id : String
    , alias : String
    , canonical : String
    , votesYes : Int
    , votesNo : Int
    , status : String
    }


type alias GrowthCache =
    { newWallets : Maybe Int
    , slips7d : Maybe Int
    , winRate : Maybe Int
    , saturated : Bool
    }


type MineKind
    = MineIdle
    | MineSuccess
    | MineError


type alias Model =
    { uid : Maybe String
    , handle : String
    , session : String
    , slips : List Slip
    , slipsLoading : Bool
    , slipsError : String
    , round : Maybe CurrentRound
    , roundLoading : Bool
    , roundError : String
    , secondsLeft : Int
    , mineBusy : Bool
    , mineMsg : String
    , mineKind : MineKind
    , blocks : List BlockRow
    , schedule : Maybe Schedule
    , chainLoading : Bool
    , chainError : String
    , leaders : List Leader
    , leadersLoading : Bool
    , boostHall : Maybe String
    , heatToast : String
    , serverHeat : Maybe (Dict String Int)
    , aliases : List AliasRow
    , aliasLoading : Bool
    , aliasBusy : Maybe String
    , aliasMsg : String
    , growthLoading : Bool
    , growthNewWallets : Maybe Int
    , growthSlips7d : Maybe Int
    , growthWinRate : Maybe Int
    , growthSaturated : Bool
    , growthDegraded : Bool
    , quizOpen : Bool
    , quizStep : Int
    , quizHall : Maybe String
    , quizPeriod : Maybe String
    , quizCourse : String
    , quizMsg : String
    , quizBusy : Bool
    , today : String
    }


type Msg
    = NoOp
    | GotNow Time.Posix
    | GotIdentity Decode.Value
    | Tick Time.Posix
    | GotSlips (Result Http.Error (Api (List Slip)))
    | RetrySlips
    | GotRound (Result Http.Error (Api CurrentRound))
    | RetryRound
    | GotRounds (Result Http.Error (Api (List BlockRow)))
    | GotBlockDetail Int (Result Http.Error BlockDetail)
    | GotSchedule (Result Http.Error (Api Schedule))
    | RetryChain
    | GotLeaders (Result Http.Error (Api (List Leader)))
    | GotAliases (Result Http.Error (Api (List AliasRow)))
    | VoteAlias AliasRow
    | GotAliasVote (Result Http.Error AliasVoteReply)
    | GotHeat (Result Http.Error (Api (Dict String Int)))
    | TapBoost String
    | HeatToastOff
    | Mine
    | GotMine (Result Http.Error MineReply)
    | GotMineCode (Maybe String) (Maybe String)
    | RefreshGrowth
    | GotGrowthStats (Result Http.Error (Api ( Int, Int, Bool )))
    | GotGrowthTele (Result Http.Error (Api ( List ( Int, Int ), Bool, Bool )))
    | QuizOpen
    | QuizClose
    | QuizPickHall String
    | QuizPickPeriod String
    | QuizBackTo Int
    | QuizCourseChanged String
    | QuizKey Int
    | QuizSubmit
    | GotQuizPost (Result Http.Error QuizReply)
    | QuizAutoClose


type Api a
    = ApiOk a
    | ApiFail String


type alias BlockDetail =
    { ticket : Maybe String
    , txCount : Maybe Int
    , txRoot : Maybe String
    , prevHash : Maybe String
    }


type alias QuizReply =
    { ok : Bool
    , duplicate : Maybe Bool
    , code : Maybe String
    , message : Maybe String
    , mineVia : Maybe String
    , mineRound : Maybe Int
    }


type alias MineReply =
    { ok : Bool
    , round : Int
    , code : Maybe String
    , message : Maybe String
    }


type alias AliasVoteReply =
    { ok : Bool
    , code : Maybe String
    , message : Maybe String
    }


expectLoose : Decode.Decoder a -> (Result Http.Error a -> msg) -> Http.Expect msg
expectLoose decoder toMsg =
    Http.expectStringResponse toMsg <|
        \response ->
            let
                decode =
                    case response of
                        Http.GoodStatus_ _ body ->
                            Decode.decodeString decoder body

                        Http.BadStatus_ _ body ->
                            Decode.decodeString decoder body

                        _ ->
                            Err (Decode.Failure "network" (Encode.int 0))
            in
            Result.mapError (\e -> Http.BadBody (decodeErrorText e)) decode


decodeErrorText : Decode.Error -> String
decodeErrorText _ =
    "request failed"


mineReplyDecoder : Decode.Decoder MineReply
mineReplyDecoder =
    Decode.map4 MineReply
        (Decode.field "ok" Decode.bool)
        (Decode.oneOf [ Decode.field "round" Decode.int, Decode.succeed 0 ])
        (maybeField "code" Decode.string)
        (maybeField "message" Decode.string)


aliasVoteReplyDecoder : Decode.Decoder AliasVoteReply
aliasVoteReplyDecoder =
    Decode.map3 AliasVoteReply
        (Decode.field "ok" Decode.bool)
        (maybeField "code" Decode.string)
        (maybeField "message" Decode.string)


quizReplyFullDecoder : Decode.Decoder QuizReply
quizReplyFullDecoder =
    Decode.map6 QuizReply
        (Decode.field "ok" Decode.bool)
        (maybeField "duplicate" Decode.bool)
        (maybeField "code" Decode.string)
        (maybeField "message" Decode.string)
        (maybeField "mining" (Decode.field "via" Decode.string))
        (maybeField "mining" (Decode.field "round" flexibleInt))



-- DECODER HELPERS


flexibleInt : Decode.Decoder Int
flexibleInt =
    Decode.oneOf
        [ Decode.int
        , Decode.map (\s -> Maybe.withDefault 0 (String.toInt (String.trim s))) Decode.string
        , Decode.map round Decode.float
        ]


flexibleString : Decode.Decoder String
flexibleString =
    Decode.oneOf
        [ Decode.string
        , Decode.map String.fromInt Decode.int
        , Decode.map String.fromFloat Decode.float
        , Decode.map (\b -> if b then "true" else "false") Decode.bool
        ]


maybeField : String -> Decode.Decoder a -> Decode.Decoder (Maybe a)
maybeField name decoder =
    Decode.maybe (Decode.field name decoder)


apiReply : Decode.Decoder a -> Decode.Decoder (Api a)
apiReply decoder =
    Decode.field "ok" Decode.bool
        |> Decode.andThen
            (\ok ->
                if ok then
                    Decode.map ApiOk decoder

                else
                    Decode.map ApiFail
                        (Decode.oneOf
                            [ Decode.field "message" Decode.string
                            , Decode.succeed "Failed."
                            ]
                        )
            )


expectApi : String -> Decode.Decoder a -> (Result Http.Error (Api a) -> msg) -> Http.Expect msg
expectApi defaultMsg decoder toMsg =
    Http.expectStringResponse toMsg <|
        \response ->
            case response of
                Http.GoodStatus_ _ body ->
                    decodeApiBody defaultMsg decoder body

                Http.BadStatus_ _ body ->
                    Ok (Result.withDefault (ApiFail defaultMsg) (decodeApiBody defaultMsg decoder body))

                _ ->
                    Err (Http.BadBody defaultMsg)


decodeApiBody : String -> Decode.Decoder a -> String -> Result Http.Error (Api a)
decodeApiBody defaultMsg decoder body =
    case Decode.decodeString (apiReply decoder) body of
        Ok api ->
            Ok api

        Err _ ->
            Err (Http.BadBody defaultMsg)



-- ENTITY DECODERS


slipDecoder : Decode.Decoder Slip
slipDecoder =
    Decode.map8 SlipBase
        (Decode.field "id" Decode.string)
        (Decode.field "title" Decode.string)
        (Decode.field "venue" Decode.string)
        (Decode.field "event_date" Decode.string)
        (Decode.field "event_time" Decode.string)
        (Decode.field "status" Decode.string)
        (maybeField "scope_type" Decode.string)
        (maybeField "scope_value" (Decode.oneOf [ Decode.string, Decode.null "" ]))
        |> Decode.andThen
            (\base ->
                Decode.map
                    (\severity ->
                        Slip base.id base.title base.venue base.eventDate base.eventTime base.status severity base.scopeType base.scopeValue
                    )
                    (maybeField "severity" Decode.string)
            )


roundDecoder : Decode.Decoder CurrentRound
roundDecoder =
    Decode.map8 CurrentRound
        (Decode.field "round" Decode.int)
        (Decode.field "ends_in_secs" flexibleInt)
        (Decode.field "reward" flexibleString)
        (maybeField "leader"
            (Decode.map2 LeaderTicket
                (Decode.oneOf [ Decode.field "score" flexibleInt, Decode.succeed 0 ])
                (Decode.oneOf [ Decode.field "ticket" Decode.string, Decode.succeed "" ])
            )
        )
        (Decode.field "status" Decode.string)
        (Decode.oneOf [ Decode.field "lattice_order" Decode.int, Decode.succeed 0 ])
        (Decode.oneOf [ Decode.field "difficulty" flexibleInt, Decode.succeed 0 ])
        (Decode.oneOf [ Decode.field "prev_hash" Decode.string, Decode.succeed "" ])


blockRowDecoder : Decode.Decoder BlockRow
blockRowDecoder =
    Decode.map8 BlockRow
        (Decode.field "number" Decode.int)
        (Decode.field "status" Decode.string)
        (maybeField "winning_score" flexibleInt)
        (maybeField "winning_ticket" Decode.string)
        (maybeField "winner" Decode.string)
        (maybeField "tx_count" flexibleInt)
        (maybeField "tx_root" Decode.string)
        (maybeField "prev_hash" Decode.string)


blockDetailDecoder : Decode.Decoder BlockDetail
blockDetailDecoder =
    Decode.field "block" <|
        Decode.map4 BlockDetail
            (maybeField "winning_ticket" Decode.string)
            (maybeField "tx_count" flexibleInt)
            (maybeField "tx_root" Decode.string)
            (maybeField "prev_hash" Decode.string)


scheduleCellDecoder : Decode.Decoder ScheduleCell
scheduleCellDecoder =
    Decode.map4 ScheduleCell
        (Decode.field "row" flexibleInt)
        (Decode.field "col" flexibleInt)
        (Decode.oneOf [ Decode.field "hall" Decode.string, Decode.succeed "" ])
        (Decode.oneOf [ Decode.field "period" Decode.string, Decode.succeed "" ])


scheduleDecoder : Decode.Decoder Schedule
scheduleDecoder =
    Decode.map6 Schedule
        (maybeField "version" Decode.int)
        (maybeField "lattice_order" Decode.int)
        (maybeField "score" flexibleInt)
        (maybeField "winner" Decode.string)
        (maybeField "ticket" Decode.string)
        (Decode.oneOf
            [ Decode.field "cells" (Decode.list scheduleCellDecoder)
            , Decode.succeed []
            ]
        )


scheduleEnvelopeDecoder : Decode.Decoder Schedule
scheduleEnvelopeDecoder =
    Decode.oneOf
        [ scheduleDecoder
        , Decode.field "schedule" scheduleDecoder
        ]


leaderDecoder : Decode.Decoder Leader
leaderDecoder =
    Decode.map4 Leader
        (Decode.field "nickname" Decode.string)
        (Decode.field "wins" flexibleInt)
        (Decode.field "earned" Decode.string)
        (Decode.field "best_score" flexibleInt)


aliasRowDecoder : Decode.Decoder AliasRow
aliasRowDecoder =
    Decode.map6 AliasRow
        (Decode.field "id" Decode.string)
        (Decode.field "alias" Decode.string)
        (Decode.field "canonical" Decode.string)
        (Decode.oneOf [ Decode.field "votes_yes" flexibleInt, Decode.succeed 0 ])
        (Decode.oneOf [ Decode.field "votes_no" flexibleInt, Decode.succeed 0 ])
        (Decode.oneOf [ Decode.field "status" Decode.string, Decode.succeed "pending" ])


teleRoundDecoder : Decode.Decoder ( Int, Int )
teleRoundDecoder =
    Decode.map2 (\r t -> ( r, t ))
        (Decode.field "round" flexibleInt)
        (Decode.oneOf [ Decode.field "tx_count" flexibleInt, Decode.succeed 0 ])


identityDecoder : Decode.Decoder ( Maybe String, String, String )
identityDecoder =
    Decode.map3 (\a b c -> ( a, b, c ))
        (maybeField "uid" Decode.string)
        (Decode.oneOf [ Decode.field "handle" Decode.string, Decode.succeed "" ])
        (Decode.oneOf [ Decode.field "session" Decode.string, Decode.succeed "" ])



-- ENCODERS


encodeMaybeInt : Maybe Int -> Encode.Value
encodeMaybeInt maybe =
    case maybe of
        Just v ->
            Encode.int v

        Nothing ->
            Encode.null


encodeMaybeString : Maybe String -> Encode.Value
encodeMaybeString maybe =
    case maybe of
        Just v ->
            Encode.string v

        Nothing ->
            Encode.null


encodeMaybe : ( a -> Encode.Value ) -> Maybe a -> Encode.Value
encodeMaybe encoder maybe =
    case maybe of
        Just v ->
            encoder v

        Nothing ->
            Encode.null


blockRowEncoder : BlockRow -> Encode.Value
blockRowEncoder b =
    Encode.object
        [ ( "number", Encode.int b.number )
        , ( "status", Encode.string b.status )
        , ( "winning_score", encodeMaybeInt b.winningScore )
        , ( "winning_ticket", encodeMaybeString b.winningTicket )
        , ( "winner", encodeMaybeString b.winner )
        , ( "tx_count", encodeMaybeInt b.txCount )
        , ( "tx_root", encodeMaybeString b.txRoot )
        , ( "prev_hash", encodeMaybeString b.prevHash )
        ]


scheduleEncoder : Schedule -> Encode.Value
scheduleEncoder s =
    Encode.object
        [ ( "version", encodeMaybeInt s.version )
        , ( "lattice_order", encodeMaybeInt s.latticeOrder )
        , ( "score", encodeMaybeInt s.score )
        , ( "winner", encodeMaybeString s.winner )
        , ( "ticket", encodeMaybeString s.ticket )
        , ( "cells"
          , Encode.list
                (\c ->
                    Encode.object
                        [ ( "row", Encode.int c.row )
                        , ( "col", Encode.int c.col )
                        , ( "hall", Encode.string c.hall )
                        , ( "period", Encode.string c.period )
                        ]
                )
                s.cells
          )
        ]


aliasRowEncoder : AliasRow -> Encode.Value
aliasRowEncoder row =
    Encode.object
        [ ( "id", Encode.string row.id )
        , ( "alias", Encode.string row.alias )
        , ( "canonical", Encode.string row.canonical )
        , ( "votes_yes", Encode.int row.votesYes )
        , ( "votes_no", Encode.int row.votesNo )
        , ( "status", Encode.string row.status )
        ]


growthCacheEncoder : Model -> Encode.Value
growthCacheEncoder model =
    Encode.object
        ([ ( "saturated", Encode.bool model.growthSaturated ) ]
            ++ (case model.growthNewWallets of
                    Just v ->
                        [ ( "newWallets", Encode.int v ) ]

                    Nothing ->
                        []
               )
            ++ (case model.growthSlips7d of
                    Just v ->
                        [ ( "slips7d", Encode.int v ) ]

                    Nothing ->
                        []
               )
            ++ (case model.growthWinRate of
                    Just v ->
                        [ ( "winRate", Encode.int v ) ]

                    Nothing ->
                        []
               )
        )



-- HELPERS


shortHex : Maybe String -> Int -> Int -> String
shortHex maybeHash head tail =
    case maybeHash of
        Nothing ->
            "—"

        Just h ->
            if h == "GENESIS" then
                "GENESIS"

            else
                let
                    s =
                        String.toLower h
                in
                if String.length s <= head + tail + 1 then
                    s

                else
                    String.slice 0 head s ++ "…" ++ String.slice (String.length s - tail) (String.length s) s


fmtTimeLeft : Int -> String
fmtTimeLeft s =
    let
        total =
            max 0 s

        m =
            total // 60

        sec =
            String.padLeft 2 '0' (String.fromInt (modBy 60 total))
    in
    String.fromInt m ++ ":" ++ sec


maxScoreForOrder : Int -> Int
maxScoreForOrder n =
    4 * n * (n - 1) + n * n - 1


barCap : Int -> Int
barCap order =
    max 8 (maxScoreForOrder order // 6)


barPct : CurrentRound -> Int
barPct current =
    clamp 8 100
        (round (100 * (1 - toFloat current.difficulty / toFloat (barCap current.latticeOrder))))


monthNumber : Time.Month -> Int
monthNumber month =
    case month of
        Time.Jan ->
            1

        Time.Feb ->
            2

        Time.Mar ->
            3

        Time.Apr ->
            4

        Time.May ->
            5

        Time.Jun ->
            6

        Time.Jul ->
            7

        Time.Aug ->
            8

        Time.Sep ->
            9

        Time.Oct ->
            10

        Time.Nov ->
            11

        Time.Dec ->
            12


posixDate : Time.Posix -> String
posixDate posix =
    String.fromInt (Time.toYear Time.utc posix)
        ++ "-"
        ++ String.padLeft 2 '0' (String.fromInt (monthNumber (Time.toMonth Time.utc posix)))
        ++ "-"
        ++ String.padLeft 2 '0' (String.fromInt (Time.toDay Time.utc posix))


orMaybe : Maybe a -> Maybe a -> Maybe a
orMaybe first fallback =
    case first of
        Just _ ->
            first

        Nothing ->
            fallback


hasIdentity : Model -> Bool
hasIdentity model =
    model.uid /= Nothing && model.session /= ""


chainErrorMessage : String -> Model -> String
chainErrorMessage message model =
    if List.isEmpty model.blocks then
        message

    else
        message ++ " — showing cached chain."


detectSaturated : List ( Int, Int ) -> Bool
detectSaturated window =
    let
        last3 =
            List.take 3 window
    in
    List.length last3 == 3 && List.all (\( _, tx ) -> tx == 0) last3


heatFromSlips : List Slip -> ( Dict String Int, Maybe String, Int )
heatFromSlips slips =
    let
        bump slip acc =
            let
                hay =
                    String.toLower (slip.title ++ " " ++ slip.venue)

                match codes ids =
                    case ( codes, ids ) of
                        ( code :: restCodes, id :: restIds ) ->
                            if String.contains (String.toLower code) hay then
                                Just id

                            else
                                match restCodes restIds

                        _ ->
                            Nothing
            in
            case match buildingCodes buildingIds of
                Just id ->
                    Dict.update id (Maybe.withDefault 0 >> (+) 1 >> Just) acc

                Nothing ->
                    acc

        heat =
            List.foldl bump (Dict.fromList (List.map (\i -> ( i, 0 )) buildingIds)) slips

        pick id acc =
            let
                count =
                    Maybe.withDefault 0 (Dict.get id heat)
            in
            if count > Tuple.second acc then
                ( Just id, count )

            else
                acc

        ( hottestId, hottestCount ) =
            List.foldl pick ( Nothing, 0 ) buildingIds
    in
    if hottestCount > 0 then
        ( heat, hottestId, hottestCount )

    else
        ( heat, Nothing, 0 )
