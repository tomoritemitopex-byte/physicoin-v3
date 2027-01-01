module Mining exposing (main)

import Browser
import Html exposing (Html, a, button, div, h1, h2, main_, p, section, span, strong, text)
import Html.Attributes exposing (attribute, class, href, style, title)
import Html.Events exposing (onClick)
import Http
import Json.Decode as Decode
import Json.Encode as Encode
import Process
import Task
import Time



-- FLAGS


type alias Flags =
    { uid : Maybe String
    , session : String
    , handle : String
    }


flagsDecoder : Decode.Decoder Flags
flagsDecoder =
    Decode.map3 Flags
        (Decode.maybe (Decode.field "uid" Decode.string))
        (Decode.field "session" Decode.string)
        (Decode.field "handle" Decode.string)



-- DATA


type alias Round =
    { number : Int
    , endsInSecs : Int
    , leader : Maybe Leader
    , latticeOrder : Int
    , difficulty : Int
    , status : String
    , prevHash : String
    }


type alias Leader =
    { score : Int
    , ticket : String
    }


type alias Receipt =
    { round : Maybe Int
    , reward : String
    , score : Int
    , nonce : String
    , createdAt : String
    }


type alias Stats =
    { acceptedProofs : Int
    , totalRewards : String
    , bestScore : Int
    , roundsWon : Int
    }


leaderDecoder : Decode.Decoder Leader
leaderDecoder =
    Decode.map2 Leader
        (Decode.field "score" Decode.int)
        (Decode.field "ticket" Decode.string)


roundDecoder : Decode.Decoder Round
roundDecoder =
    Decode.map7 Round
        (Decode.field "round" Decode.int)
        (Decode.field "ends_in_secs" Decode.int)
        (Decode.maybe (Decode.field "leader" leaderDecoder))
        (Decode.field "lattice_order" Decode.int)
        (Decode.field "difficulty" Decode.int)
        (Decode.field "status" Decode.string)
        (Decode.field "prev_hash" Decode.string)


flexibleString : Decode.Decoder String
flexibleString =
    Decode.oneOf
        [ Decode.string
        , Decode.map String.fromInt Decode.int
        ]


receiptDecoder : Decode.Decoder Receipt
receiptDecoder =
    Decode.map5 Receipt
        (Decode.maybe (Decode.field "round" Decode.int))
        (Decode.field "reward" Decode.string)
        (Decode.field "score" Decode.int)
        (Decode.field "nonce" flexibleString)
        (Decode.field "created_at" Decode.string)


statsDecoder : Decode.Decoder Stats
statsDecoder =
    Decode.map4 Stats
        (Decode.field "accepted_proofs" Decode.int)
        (Decode.field "total_rewards" Decode.string)
        (Decode.field "best_score" Decode.int)
        (Decode.maybe (Decode.field "rounds_won" Decode.int)
            |> Decode.map (Maybe.withDefault 0)
        )


type alias DashPayload =
    { receipts : List Receipt
    , stats : Stats
    , ticket : Maybe String
    , submits : Int
    }


dashDecoder : Decode.Decoder DashPayload
dashDecoder =
    Decode.map4 DashPayload
        (Decode.field "receipts" (Decode.list receiptDecoder))
        (Decode.field "stats" statsDecoder)
        (Decode.maybe (Decode.field "current_ticket" Decode.string))
        (Decode.field "submits_this_round" Decode.int)


emptyStats : Stats
emptyStats =
    { acceptedProofs = 0
    , totalRewards = "0"
    , bestScore = 0
    , roundsWon = 0
    }


roundResting : String
roundResting =
    "The round is resting — retry in a few seconds."



-- MODEL


type MsgKind
    = Info
    | Success
    | Error


type MineState
    = MineIdle
    | MineWorking
    | MineSuccess
    | MineFail


type alias Model =
    { uid : Maybe String
    , session : String
    , handle : String
    , round : Maybe Round
    , receipts : List Receipt
    , stats : Stats
    , yourTicket : Maybe String
    , submits : Int
    , secondsLeft : Int
    , message : String
    , msgKind : MsgKind
    , busy : Bool
    , loading : Bool
    , loadError : String
    , mineState : MineState
    , bounce : Bool
    }


init : Flags -> ( Model, Cmd Msg )
init flags =
    let
        model =
            { uid = flags.uid
            , session = flags.session
            , handle = flags.handle
            , round = Nothing
            , receipts = []
            , stats = emptyStats
            , yourTicket = Nothing
            , submits = 0
            , secondsLeft = 0
            , message = ""
            , msgKind = Info
            , busy = False
            , loading = True
            , loadError = ""
            , mineState = MineIdle
            , bounce = False
            }
    in
    ( model, loadAll model )


loadAll : Model -> Cmd Msg
loadAll model =
    Cmd.batch
        [ loadRound
        , loadDash model
        ]


loadRound : Cmd Msg
loadRound =
    Http.get
        { url = "/api/mining?round=current"
        , expect = roundExpect
        }


loadDash : Model -> Cmd Msg
loadDash model =
    case model.uid of
        Just uid ->
            if model.session == "" then
                Cmd.none

            else
                Http.get
                    { url = "/api/mining?user_id=" ++ uid
                    , expect = dashExpect
                    }

        Nothing ->
            Cmd.none


-- UPDATE


type Msg
    = GotRound (Result Http.Error Round)
    | GotDash (Result Http.Error ( Bool, DashPayload ))
    | Tick Time.Posix
    | PollTick Time.Posix
    | Mine
    | GotMine (Result Http.Error ( Maybe Int, Bool ))
    | BounceOff


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        GotRound (Ok round) ->
            ( { model
                | round = Just round
                , secondsLeft = round.endsInSecs
                , loading = False
                , loadError = ""
              }
            , Cmd.none
            )

        GotRound (Err httpError) ->
            ( { model
                | loading = False
                , loadError =
                    if isNetworkError httpError then
                        "Could not sync."

                    else
                        roundResting
              }
            , Cmd.none
            )

        GotDash (Ok ( True, dash )) ->
            ( { model
                | receipts = dash.receipts
                , stats = dash.stats
                , yourTicket = dash.ticket
                , submits = dash.submits
              }
            , Cmd.none
            )

        GotDash _ ->
            ( model, Cmd.none )

        Tick _ ->
            if model.secondsLeft <= 1 then
                ( { model | secondsLeft = 0 }, loadAll model )

            else
                ( { model | secondsLeft = model.secondsLeft - 1 }, Cmd.none )

        PollTick _ ->
            ( model, loadAll model )

        Mine ->
            case ( model.uid, model.session ) of
                ( Just _, "" ) ->
                    ( { model
                        | msgKind = Error
                        , message = "Unlock your wallet on Profile first — we need your session to prove it’s you."
                      }
                    , Cmd.none
                    )

                ( Nothing, _ ) ->
                    ( { model
                        | msgKind = Error
                        , message = "Unlock your wallet on Profile first — we need your session to prove it’s you."
                      }
                    , Cmd.none
                    )

                _ ->
                    if model.submits >= 25 then
                        ( { model
                            | msgKind = Error
                            , message =
                                "Cap hit — 25 entries per round. Your tickets are locked in, next round in "
                                    ++ String.fromInt model.secondsLeft
                                    ++ "s."
                          }
                        , Cmd.none
                        )

                    else if model.busy then
                        ( model, Cmd.none )

                    else
                        ( { model
                            | busy = True
                            , mineState = MineWorking
                            , msgKind = Info
                            , message = "Finding your best ticket…"
                          }
                        , Http.request
                            { method = "POST"
                            , url = "/api/mining"
                            , headers = [ Http.header "authorization" ("Bearer " ++ model.session) ]
                            , body =
                                Http.jsonBody
                                    (Encode.object
                                        [ ( "user_id", Encode.string (Maybe.withDefault "" model.uid) ) ]
                                    )
                            , expect = mineExpect
                            , timeout = Nothing
                            , tracker = Nothing
                            }
                        )

        GotMine (Ok ( roundNumber, True )) ->
            let
                roundLabel =
                    case roundNumber of
                        Just n ->
                            String.fromInt n

                        Nothing ->
                            case model.round of
                                Just r ->
                                    String.fromInt r.number

                                Nothing ->
                                    "—"
            in
            ( { model
                | busy = False
                , mineState = MineSuccess
                , msgKind = Success
                , message =
                    "Locked in for round "
                        ++ roundLabel
                        ++ " — ticket saved to your wallet. If it is the lowest when the round closes, your handle seals the block."
                , bounce = True
              }
            , Cmd.batch
                [ Task.perform (always BounceOff) (Process.sleep 650)
                , loadAll model
                ]
            )

        GotMine (Err httpError) ->
            ( { model
                | busy = False
                , mineState = MineFail
                , msgKind = Error
                , message =
                    if isNetworkError httpError then
                        "Mining failed. Retry when ready."

                    else
                        case httpError of
                            Http.BadBody message ->
                                message

                            _ ->
                                "No ticket this time — try again."
              }
            , Cmd.none
            )

        GotMine (Ok ( _, False )) ->
            ( { model | busy = False, mineState = MineFail, msgKind = Error, message = "No ticket this time — try again." }
            , Cmd.none
            )

        BounceOff ->
            ( { model | bounce = False }, Cmd.none )


isNetworkError : Http.Error -> Bool
isNetworkError error =
    case error of
        Http.NetworkError ->
            True

        Http.Timeout ->
            True

        _ ->
            False



-- EXPECTATIONS


roundExpect : Http.Expect Msg
roundExpect =
    Http.expectStringResponse GotRound <|
        \response ->
            case response of
                Http.GoodStatus_ _ body ->
                    case Decode.decodeString (Decode.field "ok" Decode.bool) body of
                        Ok True ->
                            Result.mapError (Decode.errorToString >> Http.BadBody)
                                (Decode.decodeString roundDecoder body)

                        _ ->
                            Err (Http.BadBody roundResting)

                _ ->
                    Err (Http.BadBody roundResting)


dashExpect : Http.Expect Msg
dashExpect =
    Http.expectStringResponse GotDash <|
        \response ->
            case response of
                Http.GoodStatus_ _ body ->
                    Result.mapError (Decode.errorToString >> Http.BadBody)
                        (Decode.decodeString
                            (Decode.map2
                                (\ok data -> ( ok, data ))
                                (Decode.field "ok" Decode.bool)
                                dashDecoder
                            )
                            body
                        )

                _ ->
                    Err (Http.BadBody "")


mineExpect : Http.Expect Msg
mineExpect =
    Http.expectStringResponse GotMine <|
        \response ->
            case response of
                Http.GoodStatus_ _ body ->
                    decodeMineReply body

                Http.BadStatus_ _ body ->
                    Err (Http.BadBody (mineErrorFrom body))

                _ ->
                    Err (Http.BadBody "No ticket this time — try again.")


decodeMineReply : String -> Result Http.Error ( Maybe Int, Bool )
decodeMineReply body =
    let
        result =
            Decode.decodeString
                (Decode.map3
                    (\ok code message -> { ok = ok, code = code, message = message })
                    (Decode.field "ok" Decode.bool)
                    (Decode.maybe (Decode.field "code" Decode.string))
                    (Decode.maybe (Decode.field "message" Decode.string))
                )
                body
    in
    case result of
        Err e ->
            Err (Http.BadBody (Decode.errorToString e))

        Ok reply ->
            if reply.ok then
                let
                    roundNumber =
                        Decode.decodeString (Decode.maybe (Decode.field "round" Decode.int)) body
                            |> Result.withDefault Nothing
                in
                Ok ( roundNumber, True )

            else
                Err (Http.BadBody (mineErrorFor reply.code reply.message))


mineErrorFor : Maybe String -> Maybe String -> String
mineErrorFor code message =
    let
        msg =
            Maybe.withDefault "" message
    in
    if code == Just "RATE_LIMITED" then
        "25/25 entries used this round — wait for the next round."

    else if
        (code == Just "BAD_PROOF")
            || (code == Just "PROOF_BUDGET_EXHAUSTED")
            || String.contains "eligible" (String.toLower msg)
    then
        "Not strong enough for this round — tap again, a new ticket is dealt each try."

    else if code == Just "ROUND_CLOSED" then
        "Round just closed — your next tap enters the fresh round."

    else if code == Just "TOO_WEAK" then
        "Too weak for the bar — try again, luck resets every tap."

    else if msg /= "" then
        msg

    else
        "No ticket this time — try again."


mineErrorFrom : String -> String
mineErrorFrom body =
    let
        decoded =
            Decode.decodeString
                (Decode.map2
                    (\code message -> { code = code, message = message })
                    (Decode.maybe (Decode.field "code" Decode.string))
                    (Decode.maybe (Decode.field "message" Decode.string))
                )
                body
    in
    case decoded of
        Ok { code, message } ->
            mineErrorFor code message

        Err _ ->
            "No ticket this time — try again."



-- VIEW


shortHex : Maybe String -> Int -> String
shortHex maybeHash len =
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
                if String.length s <= len then
                    s

                else
                    String.slice 0 8 s ++ "…" ++ String.slice (String.length s - 6) (String.length s) s


maxScoreForOrder : Int -> Int
maxScoreForOrder n =
    4 * n * (n - 1) + n * n - 1


barCap : Int -> Int
barCap order =
    max 8 (maxScoreForOrder order // 6)


pad2 : Int -> String
pad2 n =
    if n < 10 then
        "0" ++ String.fromInt n

    else
        String.fromInt n


clockText : Int -> String
clockText secondsLeft =
    String.fromInt (secondsLeft // 60) ++ ":" ++ pad2 (modBy 60 secondsLeft)


stampText : String -> String
stampText createdAt =
    String.replace "T" " " (String.left 16 createdAt)


statTile : String -> Html msg -> String -> Html msg
statTile label valueText hint =
    div [ class "slip rounded-2xl p-5" ]
        [ p [ class "font-mono text-[10px] uppercase tracking-widest text-ink/65" ] [ text label ]
        , valueText
        , p [ class "mt-1 font-mono text-[11px] text-ink/65" ] [ text hint ]
        ]


view : Model -> Html Msg
view model =
    let
        minutes =
            model.secondsLeft // 60

        seconds =
            pad2 (modBy 60 model.secondsLeft)

        canMine =
            case model.uid of
                Just _ ->
                    model.session /= "" && model.round /= Nothing && not model.busy && model.submits < 25

                Nothing ->
                    False

        barPct =
            case model.round of
                Just roundData ->
                    let
                        ratio =
                            toFloat (barCap roundData.latticeOrder - roundData.difficulty)
                                / toFloat (barCap roundData.latticeOrder)
                    in
                    clamp 6 100 (Basics.round (ratio * 100))

                Nothing ->
                    0

        defaultMsg =
            case model.round of
                Just _ ->
                    "Ready — one tap enters you. Lowest ticket at close takes the coin."

                Nothing ->
                    "Syncing the round…"

        msgColor =
            case model.msgKind of
                Success ->
                    "border-[#b8f345]/40 bg-[#b8f345]/10 text-[#b8f345]"

                Error ->
                    "border-brick/20 bg-brick/5 text-brick"

                Info ->
                    "border-sky/20 bg-sky/5 text-ink/60"
    in
    div [ class "min-h-screen bg-paper text-ink" ]
        [ main_ [ class "mx-auto max-w-[1120px] px-4 pb-24 pt-6 lg:pb-10 sm:px-6 sm:pt-8" ]
            [ div [ class "rounded-2xl border border-ink/10 bg-paper-2 px-4 py-3" ]
                [ p [ class "font-mono text-[11px] font-bold uppercase tracking-widest text-ink/70" ]
                    [ text "Mining happens by itself" ]
                , p [ class "mt-1 text-[13px] leading-relaxed text-ink/70" ]
                    [ text "When you post a venue change on the "
                    , a [ href "/app/board", class "font-bold underline" ] [ text "Board" ]
                    , text ", we grind your ticket in the background. This page is the manual dial — one tap, one ticket, lowest wins."
                    ]
                ]
            , div [ class "mt-6 flex flex-wrap items-end justify-between gap-4" ]
                [ div []
                    [ p [ class "font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-brick" ]
                        [ text "One tap · one ticket · lowest wins" ]
                    , h1 [ class "font-display mt-1 text-[34px] font-black leading-none tracking-tight sm:text-[40px]" ]
                        [ text "Mine "
                        , span [ class "font-normal text-ink/35" ]
                            [ text ("· Round " ++ (if model.loading then "…" else Maybe.map (.number >> String.fromInt) model.round |> Maybe.withDefault "—")) ]
                        ]
                    , p [ class "mt-2 max-w-[560px] text-[14px] leading-relaxed text-ink/60" ]
                        [ text "Tap once — we grind 64 tickets behind the scenes and keep your best. "
                        , span [ class "font-semibold text-ink/80" ] [ text "Lower ticket wins" ]
                        , text " when the round closes. Prefer invisible? Just post on Board."
                        ]
                    ]
                ]
            , section [ class "mt-8 grid grid-cols-2 gap-4 lg:grid-cols-3" ]
                [ statTile "Round"
                    (p [ class "font-display mt-1 text-3xl font-black tabular-nums" ]
                        [ text (if model.loading then "…" else Maybe.map (.number >> String.fromInt) model.round |> Maybe.withDefault "—") ]
                    )
                    (case model.round of
                        Just round ->
                            if round.status == "open" then
                                "● Live"

                            else
                                "Closed"

                        Nothing ->
                            if model.loading then
                                "Syncing…"

                            else
                                "Closed"
                    )
                , statTile "Ends in"
                    (p
                        [ class
                            ("font-display mt-1 text-3xl font-black tabular-nums "
                                ++ (if model.secondsLeft <= 15 then "text-brick" else "text-ink")
                            )
                        ]
                        [ text (minutes |> String.fromInt |> (\m -> m ++ ":" ++ seconds)) ]
                    )
                    (if model.secondsLeft <= 15 then
                        "Closing — tap now"

                     else
                        String.fromInt model.submits ++ "/25 entries used"
                    )
                , statTile "Bar to beat"
                    (div []
                        [ p [ class "font-display mt-1 text-2xl font-black tabular-nums" ]
                            [ text (Maybe.map (.difficulty >> String.fromInt) model.round |> Maybe.withDefault "—") ]
                        , div [ class "mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10" ]
                            [ div
                                [ class "h-full rounded-full bg-accent transition-all"
                                , style "width" (String.fromInt barPct ++ "%")
                                ]
                                []
                            ]
                        ]
                    )
                    "Lower ticket wins — bar sets entry bar"
                , statTile "Your ticket"
                    (p [ class "mt-1 truncate font-mono text-[13px] font-bold tabular-nums", title (Maybe.withDefault "" model.yourTicket) ]
                        [ text
                            (case model.yourTicket of
                                Just t ->
                                    "0x" ++ shortHex (Just t) 18

                                Nothing ->
                                    "— no entry yet"
                            )
                        ]
                    )
                    (if model.yourTicket == Nothing then
                        "Tap Mine to deal one"

                     else
                        "Lowest wins — tap to improve"
                    )
                , statTile "Leader ticket"
                    (p
                        [ class "mt-1 truncate font-mono text-[13px] font-bold tabular-nums"
                        , title (Maybe.withDefault "" (Maybe.andThen (.leader >> Maybe.map .ticket) model.round))
                        ]
                        [ text
                            (case Maybe.andThen .leader model.round of
                                Just leader ->
                                    "0x" ++ shortHex (Just leader.ticket) 18

                                Nothing ->
                                    "— be first"
                            )
                        ]
                    )
                    (case Maybe.andThen .leader model.round of
                        Just _ ->
                            "Current best — beat it"

                        Nothing ->
                            "No leader yet"
                    )
                , statTile "Last round code"
                    (p [ class "mt-1 truncate font-mono text-[12px] font-bold tabular-nums", title (Maybe.map .prevHash model.round |> Maybe.withDefault "") ]
                        [ text (shortHex (Maybe.map .prevHash model.round) 22) ]
                    )
                    "Chain of winners — verifiable"
                ]
            , section [ class "mt-6 rounded-[20px] slip p-5 sm:p-6 shadow-sm" ]
                [ p [ class "font-mono text-[11px] font-bold uppercase tracking-widest text-ink/65" ]
                    [ text "Reward · this round" ]
                , p [ class "font-display mt-1 text-[15px] font-black leading-snug tracking-tight" ]
                    [ text "If your ticket is lowest and reward eligibility is met, this round pays "
                    , span [ class "font-bold text-ink" ] [ text "1 $PHY" ]
                    , text " to your handle. Wallet balance is capped at "
                    , span [ class "font-bold text-ink" ] [ text "10,000 $PHY" ]
                    , text "; a capped wallet does not receive additional balance."
                    ]
                , p [ class "mt-2 font-mono text-[11px] leading-relaxed text-ink/60" ]
                    [ text "If you were invited, your inviter receives a separate "
                    , span [ class "font-bold text-ink" ] [ text "0.5 $PHY first-win reward" ]
                    , text " when actually paid. No XP, streak, difficulty, bar, or session bonus changes payout. Submitting a ticket does not mean you won."
                    ]
                ]
            , section
                [ class
                    ("slip mt-6 rounded-[20px] p-6 sm:p-7 "
                        ++ (if model.bounce then "mine-bounce" else "")
                    )
                ]
                [ div [ class "flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between" ]
                    [ div [ class "min-w-0" ]
                        [ p [ class "font-display text-[18px] font-black tracking-tight" ] [ text "Tap to mine" ]
                        , p [ class "mt-1 text-[13px] leading-relaxed text-ink/60" ]
                            [ text "We deal 64 behind the tap and keep your best. Lowest ticket at close takes the round." ]
                        ]
                    , div [ class "shrink-0 sm:w-[340px]" ]
                        [ case model.uid of
                            Nothing ->
                                a
                                    [ href "/join"
                                    , class "flex w-full items-center justify-center gap-3 rounded-full bg-ink px-6 py-4 text-[15px] font-black text-white transition hover:bg-accent hover:shadow-lg active:scale-[0.98]"
                                    ]
                                    [ span [ class "grid h-7 w-7 place-items-center rounded-full bg-white/15 text-sm" ] [ text "⛏" ]
                                    , text "Create a handle to mine"
                                    , span [ attribute "aria-hidden" "true" ] [ text "→" ]
                                    ]

                            Just _ ->
                                if model.session == "" then
                                    a
                                        [ href "/app/profile"
                                        , class "flex w-full items-center justify-center gap-3 rounded-full bg-ink px-6 py-4 text-[15px] font-black text-white transition hover:bg-accent hover:shadow-lg active:scale-[0.98]"
                                        ]
                                        [ span [ class "grid h-7 w-7 place-items-center rounded-full bg-white/15 text-sm" ] [ text "🔑" ]
                                        , text "Unlock your wallet"
                                        , span [ attribute "aria-hidden" "true" ] [ text "→" ]
                                        ]

                                else
                                    button
                                        [ onClick Mine
                                        , Html.Attributes.disabled (not canMine)
                                        , attribute "aria-busy"
                                            (if model.mineState == MineWorking then
                                                "true"

                                             else
                                                "false"
                                            )
                                        , class
                                            ("flex w-full items-center justify-center gap-3 rounded-full px-6 py-4 text-[15px] font-black transition "
                                                ++ (if canMine then
                                                        "bg-ink text-white hover:bg-accent hover:shadow-lg active:scale-[0.98]"

                                                    else
                                                        "cursor-not-allowed bg-ink/10 text-ink/60"
                                                   )
                                            )
                                        ]
                                        [ span [ class "grid h-7 w-7 place-items-center rounded-full bg-white/15 text-sm" ] [ text "⛏" ]
                                        , text
                                            (if model.busy then
                                                "Dealing…"

                                             else if model.loading then
                                                "Syncing…"

                                             else if model.submits >= 25 then
                                                "Cap reached (25/25)"

                                             else
                                                "Mine this round"
                                            )
                                        , span [ attribute "aria-hidden" "true" ] [ text "→" ]
                                        ]
                        , p [ class "mt-2 text-center font-mono text-[11px] text-ink/65" ]
                            [ text
                                ((if model.handle == "" then
                                    "No handle yet"

                                  else
                                    "@" ++ model.handle
                                 )
                                    ++ " · "
                                    ++ String.fromInt model.submits
                                    ++ "/25 entries · 1 $PHY reward"
                                )
                            ]
                        ]
                    ]
                , div
                    [ class ("mt-4 rounded-xl border px-3 py-2.5 font-mono text-[12px] leading-relaxed " ++ msgColor)
                    , attribute "aria-live" "polite"
                    ]
                    ([ text (if model.message == "" then defaultMsg else model.message) ]
                        ++ (if model.mineState == MineSuccess then
                                [ a [ href "/live", class "mt-2 block font-bold underline" ]
                                    [ text "watch it land on the chain →" ]
                                ]

                            else
                                []
                           )
                    )
                , if model.loadError /= "" then
                    div [ class "mt-3 flex items-center justify-between rounded-xl border border-brick/20 bg-brick/5 px-3 py-2 font-mono text-xs text-brick" ]
                        [ span [] [ text model.loadError ]
                        , case model.uid of
                            Just _ ->
                                button [ onClick (PollTick (Time.millisToPosix 0)), class "font-bold underline" ]
                                    [ text "Retry" ]

                            Nothing ->
                                text ""
                        ]

                  else
                    text ""
                , div [ class "mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-ink/8 pt-3 font-mono text-[11px] text-ink/65" ]
                    [ span [] [ text "Lower ticket wins · entries reset every round" ]
                    , span [ class "tabular-nums" ]
                        [ text
                            (String.fromInt model.stats.acceptedProofs
                                ++ " entries · "
                                ++ String.fromInt model.stats.roundsWon
                                ++ " wins · "
                                ++ model.stats.totalRewards
                                ++ " $PHY earned"
                            )
                        ]
                    ]
                ]
            , section [ class "slip mt-6 rounded-2xl p-5 sm:p-6" ]
                [ div [ class "flex items-center justify-between" ]
                    [ h2 [ class "font-display text-[18px] font-black tracking-tight" ] [ text "Receipts" ]
                    , span [ class "rounded-full bg-ink px-2.5 py-1 font-mono text-[10px] font-bold text-white" ]
                        [ text (String.fromInt (List.length model.receipts) ++ " saved") ]
                    ]
                , if List.isEmpty model.receipts then
                    p [ class "mt-3 rounded-xl border border-dashed border-ink/15 bg-paper px-4 py-6 text-center font-mono text-xs text-ink/65" ]
                        [ text "No receipts yet — your first tap that clears the bar lands here." ]

                  else
                    div [ class "mt-4 divide-y divide-ink/8" ]
                        (List.map receiptRow model.receipts)
                ]
            , p [ class "mt-6 text-center font-mono text-[11px] text-ink/65" ]
                [ text "Every ticket is checked on the server — nothing is trusted from the browser." ]
            ]
        , Html.node "style" [] [ text "@keyframes mine-bounce{0%{transform:scale(1)}25%{transform:scale(1.015)}50%{transform:scale(0.99)}100%{transform:scale(1)}} .mine-bounce{animation:mine-bounce 560ms cubic-bezier(.2,.8,.2,1)}" ]
        ]


receiptRow : Receipt -> Html msg
receiptRow receipt =
    div [ class "flex items-center justify-between gap-3 py-2.5 font-mono text-xs" ]
        [ span [ class "font-bold text-accent" ]
            [ text
                (case receipt.round of
                    Just n ->
                        "R" ++ String.fromInt n

                    Nothing ->
                        "CLAIM"
                )
            ]
        , span [ class "hidden text-ink/65 sm:inline" ]
            [ text ("entry " ++ receipt.nonce ++ " · score " ++ String.fromInt receipt.score) ]
        , span [ class "text-ink/65" ] [ text (stampText receipt.createdAt) ]
        , strong [ class "text-emerald-700" ] [ text ("+" ++ receipt.reward ++ " $PHY") ]
        ]



-- SUBSCRIPTIONS


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.batch
        [ Time.every 1000 Tick
        , Time.every 15000 PollTick
        ]



-- MAIN


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }
