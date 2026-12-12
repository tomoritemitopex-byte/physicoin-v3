port module Board exposing (main)

import Http
import BoardView
import BoardTypes
    exposing
        ( Api(..)
        , AliasRow
        , BlockRow
        , CurrentRound
        , GrowthCache
        , MineKind(..)
        , Model
        , Msg(..)
        , Schedule
        , Slip
        , aliasRowDecoder
        , aliasRowEncoder
        , BlockDetail
        , blockDetailDecoder
        , blockRowDecoder
        , blockRowEncoder
        , chainErrorMessage
        , detectSaturated
        , encodeMaybe
        , expectApi
        , flexibleInt
        , growthCacheEncoder
        , hasIdentity
        , identityDecoder
        , leaderDecoder
        , maybeField
        , orMaybe
        , posixDate
        , QuizReply
        , aliasVoteReplyDecoder
        , expectLoose
        , mineReplyDecoder
        , quizReplyFullDecoder
        , roundDecoder
        , scheduleDecoder
        , scheduleEncoder
        , slipDecoder
        , teleRoundDecoder
        )
import BoardView
import Browser
import Json.Decode as Decode
import Json.Encode as Encode
import Process
import Task
import Time



-- PORTS


port saveChainCache : String -> Cmd msg


port saveAliasCache : String -> Cmd msg


port saveGrowthCache : String -> Cmd msg


port saveHeatBoost : String -> Cmd msg


port clearHeatBoost : () -> Cmd msg


port identityPush : (Decode.Value -> msg) -> Sub msg



-- FLAGS


type alias Flags =
    { uid : Maybe String
    , handle : String
    , session : String
    , chainCache : Maybe ( List BlockRow, Maybe Schedule )
    , aliasCache : List AliasRow
    , growthCache : Maybe GrowthCache
    , heatBoost : Maybe String
    }


flagsDecoder : Decode.Decoder Flags
flagsDecoder =
    Decode.map7 Flags
        (maybeField "uid" Decode.string)
        (Decode.oneOf [ Decode.field "handle" Decode.string, Decode.succeed "" ])
        (Decode.oneOf [ Decode.field "session" Decode.string, Decode.succeed "" ])
        (maybeField "chainCache"
            (Decode.map2
                (\b s -> ( b, s ))
                (Decode.oneOf [ Decode.field "blocks" (Decode.list blockRowDecoder), Decode.succeed [] ])
                (maybeField "schedule" scheduleDecoder)
            )
        )
        (Decode.oneOf
            [ Decode.field "aliasCache" (Decode.list aliasRowDecoder)
            , Decode.succeed []
            ]
        )
        (maybeField "growthCache"
            (Decode.map4 GrowthCache
                (maybeField "newWallets" Decode.int)
                (maybeField "slips7d" Decode.int)
                (maybeField "winRate" Decode.int)
                (Decode.oneOf [ Decode.field "saturated" Decode.bool, Decode.succeed False ])
            )
        )
        (maybeField "heatBoost" Decode.string)



-- INIT


init : Decode.Value -> ( Model, Cmd Msg )
init rawFlags =
    let
        flags =
            case Decode.decodeValue flagsDecoder rawFlags of
                Ok decoded ->
                    decoded

                Err _ ->
                    { uid = Nothing
                    , handle = ""
                    , session = ""
                    , chainCache = Nothing
                    , aliasCache = []
                    , growthCache = Nothing
                    , heatBoost = Nothing
                    }

        ( cachedBlocks, cachedSchedule ) =
            Maybe.withDefault ( [], Nothing ) flags.chainCache

        model =
            { uid = flags.uid
            , handle = flags.handle
            , session = flags.session
            , slips = []
            , slipsLoading = True
            , slipsError = ""
            , round = Nothing
            , roundLoading = True
            , roundError = ""
            , secondsLeft = 0
            , mineBusy = False
            , mineMsg = ""
            , mineKind = MineIdle
            , blocks = cachedBlocks
            , schedule = cachedSchedule
            , chainLoading = True
            , chainError = ""
            , leaders = []
            , leadersLoading = True
            , boostHall = flags.heatBoost
            , heatToast = ""
            , serverHeat = Nothing
            , aliases =
                List.take 3 flags.aliasCache
            , aliasLoading = True
            , aliasBusy = Nothing
            , aliasMsg = ""
            , growthLoading = True
            , growthNewWallets = Maybe.andThen .newWallets flags.growthCache
            , growthSlips7d = Maybe.andThen .slips7d flags.growthCache
            , growthWinRate = Maybe.andThen .winRate flags.growthCache
            , growthSaturated = Maybe.map .saturated flags.growthCache |> Maybe.withDefault False
            , growthDegraded = False
            , quizOpen = False
            , quizStep = 1
            , quizHall = Nothing
            , quizPeriod = Nothing
            , quizCourse = ""
            , quizMsg = ""
            , quizBusy = False
            , today = ""
            }
    in
    ( model
    , Cmd.batch
        [ loadSlipsCmd
        , loadRoundCmd
        , loadRoundsCmd
        , loadScheduleCmd
        , loadLeadersCmd
        , loadAliasesCmd
        , loadHeatCmd
        , loadGrowthCmd
        , Task.perform GotNow Time.now
        ]
    )



-- COMMANDS


loadSlipsCmd : Cmd Msg
loadSlipsCmd =
    Http.get
        { url = "/api/timetable?status=pending&limit=5"
        , expect =
            expectApi "Could not load slips."
                (Decode.field "events" (Decode.list slipDecoder))
                GotSlips
        }


loadRoundCmd : Cmd Msg
loadRoundCmd =
    Http.get
        { url = "/api/mining?round=current"
        , expect = expectApi "Round is resting." roundDecoder GotRound
        }


loadRoundsCmd : Cmd Msg
loadRoundsCmd =
    Http.get
        { url = "/api/rounds?limit=5"
        , expect =
            expectApi "Could not load chain."
                (Decode.field "rounds" (Decode.list blockRowDecoder))
                GotRounds
        }


loadScheduleCmd : Cmd Msg
loadScheduleCmd =
    Http.get
        { url = "/api/schedule"
        , expect = expectApi "Could not load schedule." scheduleDecoder GotSchedule
        }


loadLeadersCmd : Cmd Msg
loadLeadersCmd =
    Http.get
        { url = "/api/rounds?view=leaders&limit=5"
        , expect =
            expectApi "Could not load leaders."
                (Decode.field "leaders" (Decode.list leaderDecoder))
                GotLeaders
        }


loadAliasesCmd : Cmd Msg
loadAliasesCmd =
    Http.get
        { url = "/api/halls/alias?status=pending"
        , expect =
            expectApi "Could not load disputes."
                (Decode.field "proposals" (Decode.list aliasRowDecoder))
                GotAliases
        }


loadHeatCmd : Cmd Msg
loadHeatCmd =
    Http.get
        { url = "/api/halls/heat"
        , expect =
            expectApi "Could not load heat."
                (Decode.field "heat" (Decode.dict flexibleInt))
                GotHeat
        }


loadGrowthCmd : Cmd Msg
loadGrowthCmd =
    Cmd.batch
        [ Http.get
            { url = "/api/stats"
            , expect =
                expectApi "Could not load stats."
                    (Decode.map3 (\a b c -> ( a, b, c ))
                        (Decode.oneOf
                            [ Decode.field "users_7d" flexibleInt
                            , Decode.field "users_new_7d" flexibleInt
                            , Decode.succeed 0
                            ]
                        )
                        (Decode.oneOf
                            [ Decode.field "events_7d" flexibleInt
                            , Decode.field "events_new_7d" flexibleInt
                            , Decode.field "events" flexibleInt
                            , Decode.succeed 0
                            ]
                        )
                        (Decode.oneOf [ Decode.field "degraded" Decode.bool, Decode.succeed False ])
                    )
                    GotGrowthStats
            }
        , Http.get
            { url = "/api/telemetry?limit=7"
            , expect =
                expectApi "Could not load telemetry."
                    (Decode.map3 (\a b c -> ( a, b, c ))
                        (Decode.oneOf
                            [ Decode.field "recentRounds" (Decode.list teleRoundDecoder)
                            , Decode.field "rounds" (Decode.list teleRoundDecoder)
                            , Decode.succeed []
                            ]
                        )
                        (Decode.oneOf
                            [ Decode.at [ "flags", "SATURATED" ] Decode.bool
                            , Decode.succeed False
                            ]
                        )
                        (Decode.oneOf [ Decode.field "degraded" Decode.bool, Decode.succeed False ])
                    )
                    GotGrowthTele
            }
        ]


blockDetailCmd : Int -> Cmd Msg
blockDetailCmd number =
    Http.get
        { url = "/api/rounds?round=" ++ String.fromInt number
        , expect = expectLoose blockDetailDecoder (GotBlockDetail number)
        }


mineCmd : String -> String -> Cmd Msg
mineCmd uid session =
    Http.request
        { method = "POST"
        , url = "/api/mining"
        , headers = [ Http.header "authorization" ("Bearer " ++ session) ]
        , body = Http.jsonBody (Encode.object [ ( "user_id", Encode.string uid ) ])
        , expect =
            expectLoose
                mineReplyDecoder
                GotMine
        , timeout = Nothing
        , tracker = Nothing
        }


voteAliasCmd : Model -> AliasRow -> Cmd Msg
voteAliasCmd model row =
    Http.request
        { method = "POST"
        , url = "/api/halls/alias"
        , headers = [ Http.header "authorization" ("Bearer " ++ model.session) ]
        , body =
            Http.jsonBody
                (Encode.object
                    [ ( "alias_name", Encode.string row.alias )
                    , ( "canonical_name", Encode.string row.canonical )
                    , ( "voter_id", Encode.string (Maybe.withDefault "" model.uid) )
                    , ( "vote", Encode.string "yes" )
                    , ( "token", Encode.string model.session )
                    ]
                )
        , expect =
            expectLoose
                aliasVoteReplyDecoder
                GotAliasVote
        , timeout = Nothing
        , tracker = Nothing
        }


quizPostCmd : Model -> Cmd Msg
quizPostCmd model =
    let
        headers =
            if model.session == "" then
                []

            else
                [ Http.header "authorization" ("Bearer " ++ model.session) ]
    in
    Http.request
        { method = "POST"
        , url = "/api/timetable"
        , headers = headers
        , body =
            Http.jsonBody
                (Encode.object
                    [ ( "title", Encode.string (String.slice 0 200 (String.trim model.quizCourse)) )
                    , ( "venue", Encode.string (String.slice 0 200 (Maybe.withDefault "" model.quizHall)) )
                    , ( "event_date", Encode.string model.today )
                    , ( "event_time", Encode.string (Maybe.withDefault "" model.quizPeriod) )
                    , ( "scope_type", Encode.string "general" )
                    , ( "created_by", Encode.string (Maybe.withDefault "" model.uid) )
                    , ( "token", Encode.string model.session )
                    , ( "_mine", Encode.bool True )
                    ]
                )
        , expect =
            expectLoose
                quizReplyFullDecoder
                GotQuizPost
        , timeout = Nothing
        , tracker = Nothing
        }


saveChainCacheCmd : Model -> Cmd Msg
saveChainCacheCmd model =
    saveChainCache
        (Encode.encode 0
            (Encode.object
                [ ( "blocks", Encode.list blockRowEncoder model.blocks )
                , ( "schedule", encodeMaybe scheduleEncoder model.schedule )
                , ( "ts", Encode.int 0 )
                ]
            )
        )



-- UPDATE HELPERS


quizPostSuccess : Model -> String -> ( Model, Cmd Msg )
quizPostSuccess model message =
    ( { model | quizBusy = False, quizMsg = message, quizCourse = "" }
    , Cmd.batch
        [ loadSlipsCmd
        , loadRoundCmd
        , Task.perform (always QuizAutoClose) (Process.sleep 700)
        ]
    )



-- UPDATE


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        NoOp ->
            ( model, Cmd.none )

        GotNow posix ->
            ( { model | today = posixDate posix }, Cmd.none )

        GotIdentity raw ->
            case Decode.decodeValue identityDecoder raw of
                Ok ( uid, handle, session ) ->
                    ( { model | uid = uid, handle = handle, session = session }, Cmd.none )

                Err _ ->
                    ( model, Cmd.none )

        Tick _ ->
            if model.secondsLeft <= 1 then
                ( { model | secondsLeft = 0 }
                , Cmd.batch [ loadRoundCmd, loadRoundsCmd ]
                )

            else
                ( { model | secondsLeft = model.secondsLeft - 1 }, Cmd.none )

        GotSlips (Ok (ApiOk slips)) ->
            ( { model | slips = List.take 5 slips, slipsLoading = False, slipsError = "" }, Cmd.none )

        GotSlips (Ok (ApiFail message)) ->
            ( { model | slips = [], slipsLoading = False, slipsError = message }, Cmd.none )

        GotSlips (Err _) ->
            ( { model | slips = [], slipsLoading = False, slipsError = "Could not load slips." }, Cmd.none )

        RetrySlips ->
            ( { model | slipsLoading = True, slipsError = "" }, loadSlipsCmd )

        GotRound (Ok (ApiOk round)) ->
            ( { model
                | round = Just round
                , roundLoading = False
                , roundError = ""
                , secondsLeft = round.endsInSecs
              }
            , Cmd.none
            )

        GotRound (Ok (ApiFail message)) ->
            ( { model | round = Nothing, roundLoading = False, roundError = message }, Cmd.none )

        GotRound (Err _) ->
            ( { model | round = Nothing, roundLoading = False, roundError = "Could not load round." }, Cmd.none )

        RetryRound ->
            ( { model | roundLoading = True, roundError = "" }, loadRoundCmd )

        GotRounds (Ok (ApiOk rounds)) ->
            let
                base =
                    List.take 5 rounds
            in
            ( { model | blocks = base, chainLoading = False, chainError = "" }
            , Cmd.batch
                (List.map (blockDetailCmd << .number) (List.take 3 base)
                    ++ [ saveChainCacheCmd { model | blocks = base } ]
                )
            )

        GotRounds (Ok (ApiFail message)) ->
            ( { model | chainLoading = False, chainError = chainErrorMessage message model }, Cmd.none )

        GotRounds (Err _) ->
            ( { model | chainLoading = False, chainError = chainErrorMessage "Could not load chain." model }, Cmd.none )

        GotBlockDetail number (Ok detail) ->
            ( { model
                | blocks =
                    List.map
                        (\b ->
                            if b.number == number then
                                { b
                                    | winningTicket = orMaybe detail.ticket b.winningTicket
                                    , txCount = orMaybe detail.txCount b.txCount
                                    , txRoot = orMaybe detail.txRoot b.txRoot
                                    , prevHash = orMaybe detail.prevHash b.prevHash
                                }

                            else
                                b
                        )
                        model.blocks
              }
            , Cmd.none
            )

        GotBlockDetail _ _ ->
            ( model, Cmd.none )

        GotSchedule (Ok (ApiOk schedule)) ->
            ( { model | schedule = Just schedule }
            , saveChainCacheCmd { model | schedule = Just schedule }
            )

        GotSchedule (Ok (ApiFail _)) ->
            ( model, Cmd.none )

        GotSchedule (Err _) ->
            ( model, Cmd.none )

        RetryChain ->
            ( { model | chainLoading = True, chainError = "" }
            , Cmd.batch [ loadRoundsCmd, loadScheduleCmd ]
            )

        GotLeaders (Ok (ApiOk leaders)) ->
            ( { model | leaders = List.take 5 leaders, leadersLoading = False }, Cmd.none )

        GotLeaders (Ok (ApiFail _)) ->
            ( { model | leaders = [], leadersLoading = False }, Cmd.none )

        GotLeaders (Err _) ->
            ( { model | leaders = [], leadersLoading = False }, Cmd.none )

        GotAliases (Ok (ApiOk proposals)) ->
            ( { model | aliases = List.take 3 proposals, aliasLoading = False }
            , saveAliasCache
                (Encode.encode 0
                    (Encode.object
                        [ ( "proposals", Encode.list aliasRowEncoder proposals )
                        , ( "ts", Encode.int 0 )
                        ]
                    )
                )
            )

        GotAliases (Ok (ApiFail _)) ->
            ( { model | aliasLoading = False }, Cmd.none )

        GotAliases (Err _) ->
            ( { model | aliasLoading = False }, Cmd.none )

        VoteAlias row ->
            if not (hasIdentity model) then
                ( { model | aliasMsg = "Unlock your wallet on Profile — we need your session to vote." }, Cmd.none )

            else
                ( { model | aliasBusy = Just row.id, aliasMsg = "" }, voteAliasCmd model row )

        GotAliasVote (Ok reply) ->
            if reply.ok then
                ( { model | aliasBusy = Nothing, aliasMsg = "Voted." }
                , Cmd.batch [ loadAliasesCmd, loadHeatCmd ]
                )

            else if reply.code == Just "RATE_LIMITED" then
                ( { model | aliasBusy = Nothing, aliasMsg = "25/25 used this round — wait for next." }, Cmd.none )

            else
                ( { model | aliasBusy = Nothing, aliasMsg = Maybe.withDefault "Vote failed." reply.message }, Cmd.none )

        GotAliasVote (Err _) ->
            ( { model | aliasBusy = Nothing, aliasMsg = "Vote failed." }, Cmd.none )

        GotHeat (Ok (ApiOk heat)) ->
            ( { model | serverHeat = Just heat }, Cmd.none )

        GotHeat _ ->
            ( model, Cmd.none )

        TapBoost id ->
            ( { model
                | boostHall = Just id
                , heatToast = "Next ticket ×1.5 for " ++ BoardTypes.buildingLabel id
              }
            , Cmd.batch
                [ saveHeatBoost
                    (Encode.encode 0
                        (Encode.object
                            [ ( "buildingId", Encode.string id )
                            , ( "ts", Encode.int 0 )
                            ]
                        )
                    )
                , Task.perform (always HeatToastOff) (Process.sleep 2600)
                ]
            )

        HeatToastOff ->
            ( { model | heatToast = "" }, Cmd.none )

        Mine ->
            if not (hasIdentity model) then
                ( { model
                    | mineKind = MineError
                    , mineMsg = "Unlock your wallet on Profile — we need your session to prove it’s you."
                  }
                , Cmd.none
                )

            else
                ( { model
                    | mineBusy = True
                    , mineKind = MineIdle
                    , mineMsg = "Dealing your ticket… (64 tries behind the tap)"
                  }
                , mineCmd (Maybe.withDefault "" model.uid) model.session
                )

        GotMine (Ok reply) ->
            if not reply.ok then
                update (GotMineCode reply.code reply.message) model

            else
                let
                    boostNote =
                        case model.boostHall of
                            Just hallId ->
                                " (×1.5 boost for " ++ BoardTypes.buildingLabel hallId ++ " applied — next ticket)"

                            Nothing ->
                                ""

                    displayRound =
                        if reply.round == 0 then
                            case model.round of
                                Just r ->
                                    String.fromInt r.round

                                Nothing ->
                                    "—"

                            else
                                String.fromInt reply.round
                in
            ( { model
                | mineBusy = False
                , mineKind = MineSuccess
                , mineMsg =
                    "Locked in for round "
                        ++ displayRound
                        ++ " — lowest ticket wins at close."
                        ++ boostNote
                , boostHall = Nothing
              }
            , Cmd.batch [ clearHeatBoost (), loadRoundCmd, loadLeadersCmd ]
            )

        GotMine (Err _) ->
            ( { model | mineBusy = False, mineKind = MineError, mineMsg = "Mining failed — tap again." }, Cmd.none )

        GotMineCode code message ->
            let
                text =
                    if code == Just "RATE_LIMITED" then
                        "25/25 used this round — wait for the next round."

                    else if code == Just "PROOF_BUDGET_EXHAUSTED" then
                        "No ticket strong enough this tap — try again, new deal each time."

                    else if code == Just "ROUND_CLOSED" then
                        "Round just closed — your next tap enters the fresh round."

                    else
                        Maybe.withDefault "No ticket this time — tap again." message
            in
            ( { model | mineBusy = False, mineKind = MineError, mineMsg = text }, Cmd.none )

        RefreshGrowth ->
            ( { model | growthLoading = True }, loadGrowthCmd )

        GotGrowthStats (Ok (ApiOk ( wallets, events, degraded ))) ->
            let
                next =
                    { model
                        | growthLoading = False
                        , growthNewWallets = Just wallets
                        , growthSlips7d = Just events
                        , growthDegraded = model.growthDegraded || degraded
                    }
            in
            ( next, saveGrowthCache (Encode.encode 0 (growthCacheEncoder next)) )

        GotGrowthStats (Ok (ApiFail _)) ->
            ( { model | growthLoading = False, growthDegraded = True }, Cmd.none )

        GotGrowthStats (Err _) ->
            ( { model | growthLoading = False, growthDegraded = True }, Cmd.none )

        GotGrowthTele (Ok (ApiOk ( rounds, saturatedFlag, degraded ))) ->
            let
                window =
                    List.take 7 rounds

                winRate =
                    if List.isEmpty window then
                        Just 0

                    else
                        let
                            wins =
                                List.filter (\( _, tx ) -> tx > 0) window
                                    |> List.length
                        in
                        Just (round (100 * toFloat wins / toFloat (List.length window)))

                saturated =
                    saturatedFlag || detectSaturated window

                next =
                    { model
                        | growthLoading = False
                        , growthWinRate = winRate
                        , growthSaturated = saturated
                        , growthDegraded = model.growthDegraded || degraded
                    }
            in
            ( next, saveGrowthCache (Encode.encode 0 (growthCacheEncoder next)) )

        GotGrowthTele (Ok (ApiFail _)) ->
            ( { model | growthLoading = False, growthDegraded = True }, Cmd.none )

        GotGrowthTele (Err _) ->
            ( { model | growthLoading = False, growthDegraded = True }, Cmd.none )

        QuizOpen ->
            ( { model
                | quizOpen = True
                , quizStep = 1
                , quizHall = Nothing
                , quizPeriod = Nothing
                , quizCourse = ""
                , quizMsg = ""
                , quizBusy = False
              }
            , Cmd.none
            )

        QuizClose ->
            ( { model | quizOpen = False, quizMsg = "" }, Cmd.none )

        QuizPickHall code ->
            ( { model | quizHall = Just code, quizStep = 2, quizMsg = "" }, Cmd.none )

        QuizPickPeriod period ->
            ( { model | quizPeriod = Just period, quizStep = 3, quizMsg = "" }, Cmd.none )

        QuizBackTo step ->
            ( { model | quizStep = step }, Cmd.none )

        QuizCourseChanged v ->
            ( { model | quizCourse = v }, Cmd.none )

        QuizKey keyCode ->
            if keyCode == 13 then
                update QuizSubmit model

            else
                ( model, Cmd.none )

        QuizSubmit ->
            if model.quizBusy then
                ( model, Cmd.none )

            else if model.uid == Nothing then
                ( { model | quizMsg = "Create a handle on Profile first." }, Cmd.none )

            else if model.quizHall == Nothing || model.quizPeriod == Nothing then
                ( { model | quizMsg = "Pick a hall and time first." }, Cmd.none )

            else if String.trim model.quizCourse == "" then
                ( { model | quizMsg = "Add the course next — what moved?" }, Cmd.none )

            else
                ( { model | quizBusy = True, quizMsg = "Posting…" }, quizPostCmd model )

        GotQuizPost (Ok reply) ->
            if not reply.ok && reply.code == Just "NO_TOKEN" then
                ( { model | quizBusy = False, quizMsg = "Unlock your wallet on Profile — we need your session to post." }, Cmd.none )

            else if reply.duplicate == Just True then
                ( { model | quizBusy = False, quizMsg = "That notice already exists." }, Cmd.none )

            else
                case ( reply.mineVia, reply.mineRound ) of
                    ( Just via, Just roundNumber ) ->
                        quizPostSuccess model
                            ("Posted — awaiting votes (server ticket via "
                                ++ via
                                ++ ", round "
                                ++ String.fromInt roundNumber
                                ++ ")."
                            )

                    _ ->
                        quizPostSuccess model "Posted — awaiting votes."

        GotQuizPost (Err _) ->
            ( { model | quizBusy = False, quizMsg = "Post failed." }, Cmd.none )

        QuizAutoClose ->
            ( { model
                | quizOpen = False
                , quizStep = 1
                , quizHall = Nothing
                , quizPeriod = Nothing
                , quizCourse = ""
                , quizMsg = ""
                , quizBusy = False
              }
            , Cmd.none
            )



-- SUBSCRIPTIONS


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.batch
        [ Time.every 1000 Tick
        , identityPush GotIdentity
        ]



-- MAIN


main : Program Decode.Value Model Msg
main =
    Browser.element
        { init = init
        , view = BoardView.view
        , update = update
        , subscriptions = subscriptions
        }
