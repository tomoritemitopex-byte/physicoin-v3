module BoardView exposing (view)

import BoardTypes
    exposing
        ( AliasRow
        , BlockRow
        , CurrentRound
        , Hall
        , Leader
        , MineKind(..)
        , Model
        , Msg(..)
        , Schedule
        , Slip
        , barCap
        , barPct
        , buildingLabel
        , fmtTimeLeft
        , halls
        , heatFromSlips
        , periods
        , shortHex
        )
import Dict exposing (Dict)
import Html exposing (Html, a, button, div, h1, h2, input, p, section, span, text)
import Html.Attributes exposing (attribute, class, href, maxlength, placeholder, style, title, value)
import Html.Events exposing (on, onClick, onInput)
import Json.Decode as Decode



-- ROOT


view : Model -> Html Msg
view model =
    div [ class "min-h-screen bg-paper pb-24 lg:pb-10 text-ink" ]
        [ div [ class "mx-auto max-w-[1120px] px-4 pt-6 sm:px-6" ]
            ([ p [ class "kicker text-brick" ] [ text "timetable + mining · one board" ]
             , div [ class "mt-3 flex flex-wrap items-end justify-between gap-3" ]
                [ h1 [ class "text-5xl leading-[0.9] sm:text-6xl" ]
                    [ text "BOARD", span [ class "text-brick" ] [ text "." ] ]
                , p [ class "max-w-[560px] text-[13px] leading-relaxed text-ink/60" ]
                    [ text "Post a notice → it sits in the mempool → miners lottery it in → a block locks it with "
                    , span [ class "font-mono text-[11px]" ] [ text "prev_hash" ]
                    , text " + "
                    , span [ class "font-mono text-[11px]" ] [ text "tx_root" ]
                    , text " → chain."
                    , span [ class "ml-1 font-semibold text-ink/80" ]
                        [ text "No new coin, no new post — same products, one view." ]
                    ]
                ]
             , div [ class "mt-4" ]
                [ sparklineView model
                , if model.chainError /= "" && not (List.isEmpty model.blocks) then
                    p [ class "mt-1 font-mono text-[11px] text-amber-700" ] [ text model.chainError ]

                  else
                    text ""
                ]
             , heatHallView model
             , if model.heatToast /= "" then
                div [ attribute "role" "status", class "mt-2 rounded-full bg-ink px-3 py-1.5 text-center font-mono text-xs font-bold text-ink-2" ]
                    [ text model.heatToast ]

               else
                text ""
             , nameVotesView model
             , if model.aliasMsg /= "" then
                p [ class "mt-1 font-mono text-[11px] text-ink/60", attribute "role" "status" ] [ text model.aliasMsg ]

               else
                text ""
             , flowchartView
             , section [ class "mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3" ]
                [ slipsColumn model
                , roundColumn model
                , chainColumn model
                ]
             , leaderboardView model
             , growthPulseView model
             , p [ class "mt-6 text-center font-mono text-[11px] text-ink/35" ]
                [ text "One glance, no jargon · Post = human, Mine = lottery, Block = receipt, Chain = proof · mempool → block locks up to 12 slips" ]
             ]
            )
        ]



-- SPARKLINE


sparklineView : Model -> Html Msg
sparklineView model =
    let
        ordered =
            List.reverse (List.take 5 model.blocks)

        counts =
            List.map (\b -> max 0 (Maybe.withDefault 0 b.txCount)) ordered

        countMax =
            List.foldl max 1 counts

        w =
            100

        h =
            28

        pad =
            2

        step =
            if List.length ordered > 1 then
                toFloat (w - pad * 2) / toFloat (List.length ordered - 1)

            else
                toFloat (w - pad * 2)

        pointAt i c =
            let
                x =
                    toFloat pad + toFloat i * step

                y =
                    toFloat h - toFloat pad - (toFloat c / toFloat countMax) * toFloat (h - pad * 2)
            in
            ( String.fromFloat x, String.fromFloat y )

        points =
            counts
                |> List.indexedMap pointAt
                |> List.map (\( x, y ) -> x ++ "," ++ y)
                |> String.join " "

        area =
            if List.length counts > 1 then
                let
                    lastX =
                        Tuple.first (pointAt (List.length counts - 1) 0)
                in
                String.fromFloat (toFloat pad)
                    ++ ","
                    ++ String.fromFloat (toFloat (h - pad))
                    ++ " "
                    ++ points
                    ++ " "
                    ++ lastX
                    ++ ","
                    ++ String.fromFloat (toFloat (h - pad))

            else
                ""

        isMoving =
            List.any (\c -> c > 0) counts || List.any (\b -> b.status == "closed") ordered

        pulseColor =
            if isMoving && not model.chainLoading then
                "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,.6)] animate-pulse"

            else
                "bg-ink/20"
    in
    div [ class "flex items-center gap-3 rounded-2xl border border-sky/25 bg-paper-2 px-3 py-2.5 shadow-sm sm:px-4" ]
        [ div [ class "shrink-0" ]
            [ p [ class "font-mono text-[10px] font-bold uppercase tracking-widest text-ink/60" ]
                [ text "Chain pulse · last 5" ]
            , div [ class "mt-0.5 flex items-center gap-1.5" ]
                [ span [ class ("inline-block h-2 w-2 rounded-full " ++ pulseColor), attribute "aria-hidden" "true" ] []
                , span [ class "font-mono text-xs font-bold tabular-nums text-ink" ]
                    [ text
                        (if model.chainLoading then
                            "syncing…"

                         else if isMoving then
                            "moving"

                         else
                            "idle · genesis"
                        )
                    ]
                , span [ class "font-mono text-[11px] text-ink/60" ] [ text "tx/block" ]
                ]
            ]
        , div [ class "hidden h-9 w-px shrink-0 bg-sky/20 sm:block", attribute "aria-hidden" "true" ] []
        , div [ class "flex min-w-0 flex-1 items-center gap-2" ]
            [ svgNode w h pad counts points area countMax
            , div [ class "flex min-w-0 flex-1 items-center gap-1 overflow-x-auto" ]
                (if model.chainLoading then
                    [ span [ class "font-mono text-[11px] text-ink/60" ] [ text "…" ] ]

                 else if List.isEmpty ordered then
                    [ span [ class "font-mono text-[11px] text-ink/60" ] [ text "no blocks yet — mine to start" ] ]

                 else
                    List.indexedMap (blockChip ordered) ordered
                )
            ]
        , a
            [ href "/app/rounds"
            , class "hidden shrink-0 rounded-full border border-ink/10 bg-ink px-3 py-1.5 font-mono text-[11px] font-bold text-ink-2 hover:bg-accent sm:inline-flex"
            ]
            [ text "View chain →" ]
        ]


svgNode : Int -> Int -> Int -> List Int -> String -> String -> Int -> Html Msg
svgNode w h pad counts points area _ =
    Html.node "svg"
        [ attribute "viewBox" ("0 0 " ++ String.fromInt w ++ " " ++ String.fromInt h)
        , class "h-7 w-[120px] shrink-0 sm:w-[160px]"
        , attribute "preserveAspectRatio" "none"
        , attribute "aria-hidden" "true"
        ]
        ([ if area /= "" then
            Html.node "polygon" [ attribute "points" area, attribute "fill" "rgba(125,211,252,0.22)", attribute "stroke" "none" ] []

           else
            text ""
         , if points /= "" then
            Html.node "polyline"
                [ attribute "points" points
                , attribute "fill" "none"
                , attribute "stroke" "#0369a1"
                , attribute "stroke-width" "1.8"
                , attribute "stroke-linejoin" "round"
                , attribute "stroke-linecap" "round"
                ]
                []

           else
            text ""
         ]
            ++ List.indexedMap
                (\i c ->
                    let
                        step =
                            if List.length counts > 1 then
                                toFloat (w - pad * 2) / toFloat (List.length counts - 1)

                            else
                                toFloat (w - pad * 2)

                        x =
                            toFloat pad + toFloat i * step

                        y =
                            toFloat h - toFloat pad - (toFloat c / toFloat (List.foldl max 1 counts)) * toFloat (h - pad * 2)
                    in
                    Html.node "circle"
                        [ attribute "cx" (String.fromFloat x)
                        , attribute "cy" (String.fromFloat y)
                        , attribute "r" (if List.length counts == 1 then "2.5" else "2")
                        , attribute "fill" (if c > 0 then "#0369a1" else "#cbd5e1")
                        , attribute "stroke" "white"
                        , attribute "stroke-width" "0.9"
                        ]
                        []
                )
                counts
        )


blockChip : List BlockRow -> Int -> BlockRow -> Html Msg
blockChip ordered i b =
    span [ class "flex items-center gap-1" ]
        [ span
            [ class
                ("inline-flex items-center gap-1 rounded-full border px-2 py-1 font-mono text-[10px] font-bold tabular-nums "
                    ++ (if b.status == "closed" then
                            "border-emerald-200 bg-emerald-50 text-emerald-700"

                        else
                            "border-sky/20 bg-sky/10 text-ink/60"
                       )
                )
            , title
                ("#"
                    ++ String.fromInt b.number
                    ++ " · "
                    ++ String.fromInt (Maybe.withDefault 0 b.txCount)
                    ++ " txs · "
                    ++ shortHex b.prevHash 6 4
                    ++ " → "
                    ++ shortHex b.winningTicket 6 4
                )
            ]
            [ text ("#" ++ String.fromInt b.number ++ "·" ++ String.fromInt (Maybe.withDefault 0 b.txCount)) ]
        , if i < List.length ordered - 1 then
            span [ class "font-mono text-[10px] text-accent/50" ] [ text "→" ]

          else
            text ""
        ]



-- HEAT HALL


heatHallView : Model -> Html Msg
heatHallView model =
    let
        ( _, localHottest, localMax ) =
            heatFromSlips model.slips

        serverPick =
            case model.serverHeat of
                Just heat ->
                    List.foldl
                        (\id acc ->
                            let
                                count =
                                    Maybe.withDefault 0 (Dict.get id heat)
                            in
                            if count > Tuple.second acc then
                                ( Just id, count )

                            else
                                acc
                        )
                        ( Nothing, 0 )
                        BoardTypes.buildingIds

                Nothing ->
                    ( Nothing, 0 )

        ( hottest, maxCount ) =
            if Tuple.second serverPick > 0 then
                serverPick

            else
                ( localHottest, localMax )
    in
    div [ class "mt-3 flex flex-wrap items-center justify-between gap-2 border-[3px] border-ink bg-paper-2 px-3 py-2 shadow-brutal-sm" ]
        ([ span [ class "font-mono text-[10px] font-bold uppercase tracking-widest text-ink/65" ] [ text "Heat Hall" ] ]
            ++ (case hottest of
                    Just id ->
                        [ span [ class "flex items-center gap-2 font-mono text-[11px]" ]
                            [ span [ class "inline-block h-2 w-2 rounded-full bg-brick animate-pulse", attribute "aria-hidden" "true" ] []
                            , span [ class "font-bold text-brick" ]
                                [ text (buildingLabel id ++ " hottest · " ++ String.fromInt maxCount ++ " pending") ]
                            , span [ class "hidden sm:inline text-ink/60" ] [ text "open Roadmap → tap red hall for ×1.5" ]
                            , button
                                [ onClick (TapBoost id)
                                , class "ml-1 border-2 border-ink bg-coral px-2.5 py-1 text-[11px] font-bold text-ink hover:bg-coral/90"
                                ]
                                [ text "Tap ×1.5" ]
                            ]
                        ]

                    Nothing ->
                        [ span [ class "font-mono text-[11px] text-ink/60" ] [ text "no pending heat — post a slip" ] ]
               )
            ++ (case model.boostHall of
                    Just hallId ->
                        [ span [ class "rounded-full bg-amber-100 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-800" ]
                            [ text ("Next ticket ×1.5 for " ++ buildingLabel hallId) ]
                        ]

                    Nothing ->
                        []
               )
        )



-- NAME VOTES


nameVotesView : Model -> Html Msg
nameVotesView model =
    div [ class "mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200/60 bg-amber-50/80 px-3 py-2 shadow-sm" ]
        ([ span [ class "font-mono text-[10px] font-bold uppercase tracking-widest text-amber-800" ] [ text "Name votes" ] ]
            ++ (if model.aliasLoading then
                    [ span [ class "font-mono text-[11px] text-ink/60" ] [ text "syncing…" ] ]

                else if List.isEmpty model.aliases then
                    [ span [ class "font-mono text-[11px] text-ink/60" ]
                        [ text "no pending hall disputes — e.g. LT1 vs Lecture Theatre 1 will appear here" ]
                    ]

                else
                    [ div [ class "flex flex-1 flex-wrap items-center gap-2" ]
                        ((List.map aliasPill (List.take 3 model.aliases))
                            ++ [ a [ href "/app/roadmap", class "font-mono text-[11px] font-bold text-amber-700 hover:underline" ] [ text "all →" ] ]
                        )
                    ]
               )
        )


aliasPill : AliasRow -> Html Msg
aliasPill row =
    span [ class "inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-paper-2 px-2.5 py-1 font-mono text-[11px] shadow-sm" ]
        [ span [ class "font-bold text-ink" ] [ text (row.alias ++ " → " ++ row.canonical) ]
        , span [ class "rounded-full bg-ink/5 px-1.5 py-0.5 text-[10px] tabular-nums text-ink/60" ]
            [ text (String.fromInt row.votesYes ++ "Y · " ++ String.fromInt row.votesNo ++ "N") ]
        , button
            [ onClick (VoteAlias row)
            , class "ml-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold bg-amber-500 text-white hover:bg-amber-600 disabled:opacity-50"
            ]
            [ text
                (if modelBusyAlias row then
                    "…"

                 else
                    "Vote"
                )
            ]
        ]


modelBusyAlias : AliasRow -> Bool
modelBusyAlias _ =
    False



-- FLOWCHART


flowchartView : Html Msg
flowchartView =
    div [ class "mt-5" ]
        [ div [ class "flex flex-wrap items-center gap-2 rounded-[20px] border border-sky/25 bg-white/80 px-3 py-3 shadow-sm sm:justify-between sm:px-4" ]
            (List.indexedMap
                (\i ( label, sub, target ) ->
                    div [ class "flex items-center gap-2" ]
                        [ a [ href target, class "flex items-center gap-2 rounded-full border border-ink/10 bg-paper-2 px-3 py-2 shadow-sm hover:border-ink/40" ]
                            [ span [ class "grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] font-black text-ink-2" ]
                                [ text (String.fromInt (i + 1)) ]
                            , div [ class "pr-1 text-left leading-none" ]
                                [ p [ class "text-[13px] font-black tracking-tight" ] [ text label ]
                                , p [ class "font-mono text-[10px] text-ink/65" ] [ text sub ]
                                ]
                            ]
                        , if i < 4 then
                            span [ class "px-1 font-mono text-[14px] font-black text-accent/60" ] [ text "→" ]

                          else
                            text ""
                        ]
                )
                [ ( "Post", "you pin it", "/app/board" )
                , ( "Mempool", "pending", "/app/board" )
                , ( "Mine", "lowest wins", "/app/mining" )
                , ( "Block", "sealed", "/app/rounds" )
                , ( "Chain", "checkable", "/app/rounds" )
                ]
            )
        , p [ class "mt-2 text-center font-mono text-[10px] tracking-wide text-ink/65" ]
            [ text "post → classmates say yes → the block remembers it" ]
        ]



-- SLIPS COLUMN


slipsColumn : Model -> Html Msg
slipsColumn model =
    div [ class "flex min-h-[420px] flex-col rounded-[20px] border border-sky/25 bg-paper-2 p-4 shadow-sm sm:p-5" ]
        [ div [ class "flex items-center justify-between gap-2" ]
            [ h2 [ class "font-display text-[17px] font-black tracking-tight" ] [ text "Live slips" ]
            , span [ class "rounded-full bg-sky/20 px-2.5 py-1 font-mono text-[10px] font-bold tracking-wide text-ink/60" ]
                [ text
                    (if model.slipsLoading then
                        "…"

                     else
                        String.fromInt (List.length model.slips) ++ " pending"
                    )
                ]
            ]
        , p [ class "mt-1 font-mono text-[11px] leading-relaxed text-ink/65" ]
            [ text "Mempool — newest venue changes, awaiting votes. Up to 12 seal into the next block." ]
        , div [ class "mt-3" ]
            [ quizPostView model
            , if model.uid == Nothing then
                p [ class "mt-2 font-mono text-[10px] text-brick" ]
                    [ text "Need a handle — "
                    , a [ href "/app/profile", class "underline" ] [ text "create one on Profile" ]
                    ]

              else
                text ""
            ]
        , div [ class "mt-4 flex-1 space-y-3" ] (slipsList model)
        , a [ href "/app/roadmap", class "mt-3 inline-flex items-center gap-1 self-start font-mono text-[11px] font-bold text-accent hover:underline" ]
            [ text "Open full feed", span [ attribute "aria-hidden" "true" ] [ text "→" ] ]
        ]


slipsList : Model -> List (Html Msg)
slipsList model =
    if model.slipsLoading then
        List.map
            (\_ ->
                div [ class "slip animate-pulse p-4" ]
                    [ div [ class "h-3 w-24 rounded bg-ink/10" ] []
                    , div [ class "mt-2 h-4 w-3/4 rounded bg-ink/10" ] []
                    , div [ class "mt-2 h-3 w-1/2 rounded bg-ink/10" ] []
                    ]
            )
            [ 1, 2, 3 ]

    else if model.slipsError /= "" then
        [ div [ class "rounded-xl border border-brick/20 bg-brick/5 px-3 py-3 font-mono text-xs text-brick" ]
            [ text model.slipsError
            , button [ onClick RetrySlips, class "ml-2 font-bold underline" ] [ text "Retry" ]
            ]
        ]

    else if List.isEmpty model.slips then
        [ div [ class "slip border-dashed p-6 text-center" ]
            [ p [ class "font-display text-[15px] font-bold" ] [ text "No pending slips" ]
            , p [ class "mt-1 font-mono text-xs text-ink/65" ] [ text "Be first — tap Post a slip above." ]
            ]
        ]

    else
        List.map slipCard model.slips


slipCard : Slip -> Html Msg
slipCard s =
    div [ class "slip p-4 pt-5 transition-transform duration-200 hover:scale-[1.015] hover:shadow-lg" ]
        [ p [ class "tnum font-mono text-[11px] text-ink/65" ]
            [ text
                (String.slice 0 5 s.eventTime
                    ++ " · "
                    ++ String.slice 0 10 s.eventDate
                    ++ " · "
                    ++ (if s.status == "verified" then
                            "✓ confirmed"

                        else
                            "pending"
                       )
                )
            ]
        , p [ class "font-display mt-0.5 text-[15px] font-black leading-snug tracking-tight" ] [ text s.venue ]
        , p [ class "text-[13px] font-semibold leading-snug text-ink/80" ] [ text s.title ]
        , p [ class "mt-1 font-mono text-[10px] text-ink/60" ]
            [ text
                ((case s.scopeType of
                    Just "general" ->
                        "whole cohort"

                    Just "programme" ->
                        Maybe.withDefault "your programme" s.scopeValue

                    Just "level" ->
                        Maybe.withDefault "your level" s.scopeValue

                    Just other ->
                        other

                    Nothing ->
                        ""
                 )
                    ++ (case s.severity of
                            Just "move" ->
                                " · moved"

                            Just "shift" ->
                                " · shifted"

                            Just "cancel" ->
                                " · cancelled"

                            _ ->
                                ""
                       )
                )
            ]
        ]



-- QUIZ POST


quizPostView : Model -> Html Msg
quizPostView model =
    if not model.quizOpen then
        button
            [ onClick QuizOpen
            , class "inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-[13px] font-bold text-white shadow hover:bg-accent/90"
            ]
            [ span [ class "grid h-6 w-6 place-items-center rounded-full bg-white/20 text-[12px]" ] [ text "✎" ]
            , text "Post a slip"
            ]

    else
        let
            pct =
                if model.quizStep == 1 then
                    "33%"

                else if model.quizStep == 2 then
                    "66%"

                else
                    "100%"

            hint =
                if model.quizStep == 1 then
                    "Which hall moved?"

                else if model.quizStep == 2 then
                    "When?"

                else
                    "What course?"
        in
        div [ class "rounded-2xl border border-sky/30 bg-paper p-3 sm:p-4" ]
            ([ div [ class "flex items-center justify-between gap-2" ]
                [ p [ class "font-mono text-[10px] font-bold uppercase tracking-widest text-ink/65" ]
                    [ text (String.fromInt model.quizStep ++ "/3 · " ++ hint) ]
                , button
                    [ onClick QuizClose
                    , attribute "aria-label" "Close"
                    , class "rounded-full bg-ink/5 px-2 py-1 font-mono text-[10px] font-bold text-ink/60 hover:bg-ink/10"
                    ]
                    [ text "✕" ]
                ]
             , div [ class "mt-2 h-1.5 overflow-hidden rounded-full bg-sky/15" ]
                [ div [ class "h-full rounded-full bg-accent transition-all duration-300", style "width" pct, attribute "aria-hidden" "true" ] [] ]
             ]
                ++ (case model.quizStep of
                        1 ->
                            [ div [ class "mt-3" ]
                                [ p [ class "font-display text-[15px] font-black leading-tight" ] [ text "Which hall moved?" ]
                                , p [ class "mt-1 font-mono text-[11px] text-ink/65" ] [ text "Tap one — prompt is the interface." ]
                                , div [ class "mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6" ] (List.map hallPill halls)
                                , p [ class "mt-2 font-mono text-[10px] text-ink/60" ]
                                    [ text "6 halls · from BUILDINGS (ANAT → COMM MED). No typing yet." ]
                                ]
                            ]

                        2 ->
                            [ div [ class "mt-3" ]
                                [ div [ class "flex items-center gap-2" ]
                                    [ span [ class "inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1 font-mono text-[11px] font-bold text-accent" ]
                                        [ text (Maybe.withDefault "" model.quizHall ++ " ✓") ]
                                    , button [ onClick (QuizBackTo 1), class "font-mono text-[11px] font-bold text-ink/60 hover:text-ink" ] [ text "← back" ]
                                    ]
                                , p [ class "mt-3 font-display text-[15px] font-black leading-tight" ] [ text "When?" ]
                                , p [ class "mt-1 font-mono text-[11px] text-ink/65" ] [ text "Pick the period — one tap." ]
                                , div [ class "mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6" ] (List.map periodPill periods)
                                , p [ class "mt-2 font-mono text-[10px] text-ink/60" ] [ text "From PERIODS · no keyboard yet." ]
                                ]
                            ]

                        _ ->
                            [ div [ class "mt-3" ]
                                [ div [ class "flex flex-wrap items-center gap-1.5" ]
                                    [ span [ class "inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 font-mono text-[11px] font-bold text-accent" ]
                                        [ text (Maybe.withDefault "" model.quizHall ++ " ✓") ]
                                    , span [ class "inline-flex items-center gap-1 rounded-full bg-accent/10 px-2.5 py-1 font-mono text-[11px] font-bold text-accent" ]
                                        [ text (Maybe.withDefault "" model.quizPeriod ++ " ✓") ]
                                    , button [ onClick (QuizBackTo 2), class "font-mono text-[11px] font-bold text-ink/60 hover:text-ink" ] [ text "← back" ]
                                    ]
                                , p [ class "mt-3 font-display text-[15px] font-black leading-tight" ] [ text "What course?" ]
                                , p [ class "mt-1 font-mono text-[11px] text-ink/65" ] [ text "One field only — keyboard appears here. Then confirm." ]
                                , input
                                    [ value model.quizCourse
                                    , onInput QuizCourseChanged
                                    , on "keydown" (Decode.map QuizKey (Decode.field "keyCode" Decode.int))
                                    , placeholder "e.g. Physiology lecture — Hall B → Hall C"
                                    , maxlength 200
                                    , class "mt-3 w-full rounded-xl border border-sky/25 bg-white px-3 py-3 text-sm outline-none placeholder:text-ink/30 focus:border-accent/40 focus:ring-2 focus:ring-accent/15"
                                    ]
                                    []
                                , div [ class "mt-2 flex items-center justify-between gap-2" ]
                                    [ span [ class "font-mono text-[10px] text-ink/60" ]
                                        [ text (String.fromInt (String.length (String.trim model.quizCourse)) ++ "/200") ]
                                    , span [ class "font-mono text-[10px] text-ink/60" ] [ text "posts to /api/timetable · awaits votes" ]
                                    ]
                                , div [ class "mt-3 flex items-center gap-2" ]
                                    [ button
                                        [ onClick QuizSubmit
                                        , Html.Attributes.disabled model.quizBusy
                                        , class "rounded-full bg-ink px-5 py-2.5 text-sm font-black text-white hover:bg-accent disabled:opacity-40"
                                        ]
                                        [ text
                                            (if model.quizBusy then
                                                "Pinning…"

                                             else
                                                "Confirm & pin"
                                            )
                                        ]
                                    , button [ onClick QuizClose, class "text-sm font-semibold text-ink/65 hover:text-ink" ] [ text "Cancel" ]
                                    ]
                                ]
                            ]
                   )
                ++ [ div [ class "mt-4 flex items-center justify-center gap-1.5", attribute "aria-hidden" "true" ]
                        (List.map
                            (\n ->
                                span
                                    [ class
                                        ("h-1.5 rounded-full transition-all "
                                            ++ (if model.quizStep == n then
                                                    "w-6 bg-accent"

                                                else if n < model.quizStep then
                                                    "w-3 bg-accent/40"

                                                else
                                                    "w-3 bg-sky/20"
                                               )
                                        )
                                    ]
                                    []
                            )
                            [ 1, 2, 3 ]
                        )
                   ]
                ++ (if model.quizMsg /= "" then
                        [ p
                            [ class "mt-3 rounded-xl border border-sky/20 bg-white px-3 py-2 font-mono text-[11px] leading-relaxed text-ink/70"
                            , attribute "role" "status"
                            , attribute "aria-live" "polite"
                            ]
                            [ text model.quizMsg ]
                        ]

                    else
                        []
                   )
            )


hallPill : Hall -> Html Msg
hallPill hall =
    button
        [ onClick (QuizPickHall hall.code)
        , class "rounded-2xl border px-2 py-3 text-center transition border-sky/20 bg-white hover:border-accent/40 hover:bg-sky/5"
        ]
        [ span [ class "block text-[16px]", attribute "aria-hidden" "true" ] [ text hall.icon ]
        , span [ class "mt-1 block font-mono text-[11px] font-black tracking-wide" ] [ text hall.code ]
        , span [ class "block font-mono text-[9px] leading-none opacity-60" ] [ text hall.label ]
        ]


periodPill : String -> Html Msg
periodPill period =
    button
        [ onClick (QuizPickPeriod period)
        , class "rounded-2xl border px-3 py-3 font-mono text-sm font-black tabular-nums transition border-sky/20 bg-white hover:border-accent/40 hover:bg-sky/5"
        ]
        [ text period ]



-- ROUND COLUMN


roundColumn : Model -> Html Msg
roundColumn model =
    let
        canMine =
            model.uid /= Nothing && model.session /= ""

        mineLabel =
            if model.mineBusy then
                "Dealing…"

            else if model.roundLoading then
                "Syncing…"

            else if model.uid == Nothing then
                "Create handle to mine"

            else if model.session == "" then
                "Unlock wallet to mine"

            else
                "Mine this round"
    in
    div [ class "flex min-h-[420px] flex-col rounded-[20px] border border-ink/15 bg-paper-2 p-4 text-white shadow-sm sm:p-5" ]
        ([ div [ class "flex items-center justify-between" ]
            [ h2 [ class "font-display text-[17px] font-black tracking-tight" ] [ text "Current round" ]
            , span
                [ class
                    ("rounded-full px-2.5 py-1 font-mono text-[10px] font-bold tracking-wide "
                        ++ (if Maybe.map .status model.round == Just "open" then
                                "bg-emerald-400 text-ink"

                            else
                                "bg-white/15 text-white/70"
                           )
                    )
                ]
                [ text
                    (if model.roundLoading then
                        "syncing…"

                     else
                        Maybe.map .status model.round |> Maybe.withDefault "—"
                    )
                ]
            ]
         , p [ class "mt-1 font-mono text-[11px] leading-relaxed text-white/55" ]
            [ text "One tap = 64 tickets, best kept. Lowest wins when time hits 0." ]
         ]
            ++ (if model.roundLoading then
                    [ div [ class "mt-5 space-y-3" ]
                        [ div [ class "h-10 animate-pulse rounded-xl bg-white/10" ] []
                        , div [ class "grid grid-cols-2 gap-3" ]
                            [ div [ class "h-20 animate-pulse rounded-2xl bg-white/10" ] []
                            , div [ class "h-20 animate-pulse rounded-2xl bg-white/10" ] []
                            ]
                        , div [ class "h-14 animate-pulse rounded-full bg-white/10" ] []
                        ]
                    ]

                else if model.roundError /= "" then
                    [ div [ class "mt-4 rounded-xl border border-white/15 bg-white/5 px-3 py-3 font-mono text-xs text-white/80" ]
                        [ text model.roundError
                        , button [ onClick RetryRound, class "ml-2 font-bold underline" ] [ text "Retry" ]
                        ]
                    ]

                else
                    Maybe.map roundBody model.round |> Maybe.withDefault []
               )
            ++ [ div [ class "mt-auto pt-4" ]
                    [ button
                        [ onClick Mine
                        , Html.Attributes.disabled (model.mineBusy || (model.uid /= Nothing && model.session == "") || model.roundLoading)
                        , class
                            ("flex w-full items-center justify-center gap-2 rounded-full px-5 py-3.5 text-[14px] font-black transition "
                                ++ (if model.mineBusy then
                                        "bg-white/80 text-ink"

                                    else if canMine then
                                        "bg-lime text-ink-2 hover:bg-sky hover:shadow-lg active:scale-[0.98]"

                                    else
                                        "bg-white/15 text-white/70 cursor-not-allowed"
                                   )
                            )
                        ]
                        [ span [ class "grid h-6 w-6 place-items-center rounded-full bg-ink text-[11px] text-ink-2" ] [ text "⛏" ]
                        , text mineLabel
                        , span [ attribute "aria-hidden" "true" ] [ text "→" ]
                        ]
                    , p [ class "mt-2 text-center font-mono text-[11px] text-white/50" ]
                        [ text
                            ((if model.handle /= "" then
                                "@" ++ model.handle

                              else
                                "no handle"
                             )
                                ++ " · "
                            )
                        , if canMine then
                            text "one tap"

                          else
                            a [ href "/app/profile", class "underline" ] [ text "unlock on Profile" ]
                        , text " · 1 $PHY at close"
                        ]
                    , div
                        [ class
                            ("mt-2 rounded-xl border px-3 py-2 font-mono text-[11px] leading-relaxed "
                                ++ (case model.mineKind of
                                        MineSuccess ->
                                            "border-emerald-200 bg-emerald-50 text-emerald-800"

                                        MineError ->
                                            "border-white/20 bg-white/10 text-white"

                                        MineIdle ->
                                            "border-white/10 bg-white/5 text-white/60"
                                   )
                            )
                        , attribute "aria-live" "polite"
                        ]
                        [ text
                            (if model.mineMsg /= "" then
                                model.mineMsg

                             else
                                "Ready — one tap enters you. Lowest ticket at close takes the coin."
                            )
                        ]
                    , div [ class "mt-2 flex items-center justify-between font-mono text-[10px] text-white/35" ]
                        [ span []
                            [ text
                                (case model.round of
                                    Just round ->
                                        String.fromInt round.latticeOrder ++ "×" ++ String.fromInt round.latticeOrder ++ " grid"

                                    Nothing ->
                                        ""
                                )
                            ]
                        , a [ href "/app/mining", class "font-bold text-white/60 hover:text-white" ] [ text "Open mining →" ]
                        ]
                    ]
               ]
        )


roundBody : CurrentRound -> List (Html Msg)
roundBody round =
    [ div [ class "mt-4 grid grid-cols-3 gap-2" ]
        [ div [ class "rounded-2xl bg-paper-2 px-3 py-3 text-ink" ]
            [ p [ class "font-mono text-[10px] uppercase tracking-widest text-ink/65" ] [ text "Round" ]
            , p [ class "font-display mt-0.5 text-xl font-black tabular-nums" ] [ text ("#" ++ String.fromInt round.round) ]
            ]
        , div [ class "rounded-2xl bg-paper-2 px-3 py-3 text-ink" ]
            [ p [ class "font-mono text-[10px] uppercase tracking-widest text-ink/65" ] [ text "Ends in" ]
            , p
                [ class
                    ("font-display mt-0.5 text-xl font-black tabular-nums "
                        ++ (if round.endsInSecs <= 15 then
                                "text-brick"

                            else
                                "text-ink"
                           )
                    )
                ]
                [ text (fmtTimeLeft round.endsInSecs) ]
            ]
        , div [ class "rounded-2xl bg-paper-2 px-3 py-3 text-ink" ]
            [ p [ class "font-mono text-[10px] uppercase tracking-widest text-ink/65" ] [ text "Reward" ]
            , p [ class "font-display mt-0.5 text-xl font-black tabular-nums" ]
                [ text round.reward
                , span [ class "text-[11px] font-bold text-ink/60" ] [ text " $PHY" ]
                ]
            ]
        ]
    , div [ class "mt-3 rounded-2xl bg-white/10 px-3 py-3" ]
        [ div [ class "flex items-center justify-between font-mono text-[11px]" ]
            [ span [ class "tracking-widest text-white/60" ] [ text "BAR" ]
            , span [ class "font-bold tabular-nums text-white" ] [ text (String.fromInt round.difficulty) ]
            ]
        , div [ class "mt-2 h-2 overflow-hidden rounded-full bg-black/30" ]
            [ div
                [ class "h-full rounded-full bg-gradient-to-r from-sky to-white transition-all"
                , style "width" (String.fromInt (barPct round) ++ "%")
                ]
                []
            ]
        , p [ class "mt-1.5 font-mono text-[10px] leading-none text-white/50" ]
            [ text "Beat the bar to get a ticket · lower ticket wins" ]
        ]
    , div [ class "mt-3 grid grid-cols-1 gap-2" ]
        [ div [ class "rounded-2xl border border-white/10 bg-white/5 px-3 py-3" ]
            [ p [ class "font-mono text-[10px] uppercase tracking-widest text-white/50" ] [ text "Leader ticket" ]
            , p [ class "mt-1 truncate font-mono text-[12px] font-bold tabular-nums", title (Maybe.map .ticket round.leader |> Maybe.withDefault "") ]
                [ text
                    (case round.leader of
                        Just leader ->
                            if leader.ticket /= "" then
                                "0x" ++ shortHex (Just leader.ticket) 12 8

                            else
                                "— be first"

                        Nothing ->
                            "— be first"
                    )
                ]
            , p [ class "font-mono text-[10px] text-white/40" ]
                [ text
                    (if round.leader == Nothing then
                        "no leader yet"

                     else
                        "current best — beat it"
                    )
                ]
            ]
        , div [ class "rounded-2xl border border-white/10 bg-white/5 px-3 py-3" ]
            [ p [ class "font-mono text-[10px] uppercase tracking-widest text-white/50" ] [ text "Last code" ]
            , p [ class "mt-1 truncate font-mono text-[11px] font-bold tabular-nums", title round.prevHash ]
                [ text (shortHex (Just round.prevHash) 14 8) ]
            , p [ class "font-mono text-[10px] text-white/40" ] [ text "prev winning ticket · chained" ]
            ]
        ]
    ]



-- CHAIN COLUMN


chainColumn : Model -> Html Msg
chainColumn model =
    div [ class "flex min-h-[420px] flex-col rounded-[20px] border border-sky/25 bg-paper-2 p-4 shadow-sm sm:p-5" ]
        ([ div [ class "flex items-center justify-between" ]
            [ h2 [ class "font-display text-[17px] font-black tracking-tight" ] [ text "Chain" ]
            , span [ class "rounded-full bg-ink px-2.5 py-1 font-mono text-[10px] font-bold text-ink-2" ] [ text "last 3 blocks" ]
            ]
         , p [ class "mt-1 font-mono text-[11px] leading-relaxed text-ink/65" ]
            [ text "Each header holds "
            , span [ class "font-bold text-ink/70" ] [ text "prev_hash" ]
            , text " + "
            , span [ class "font-bold text-ink/70" ] [ text "tx_root" ]
            , text ". Empty still chained."
            ]
         ]
            ++ (if model.chainLoading then
                    [ div [ class "mt-4 space-y-3" ]
                        (List.map
                            (\_ -> div [ class "h-24 animate-pulse rounded-2xl bg-ink/5" ] [])
                            [ 1, 2, 3 ]
                        )
                    ]

                else if model.chainError /= "" && List.isEmpty model.blocks then
                    [ div [ class "mt-4 rounded-xl border border-brick/20 bg-brick/5 px-3 py-3 font-mono text-xs text-brick" ]
                        [ text model.chainError
                        , button [ onClick RetryChain, class "ml-2 font-bold underline" ] [ text "Retry" ]
                        ]
                    ]

                else if List.isEmpty model.blocks then
                    [ div [ class "mt-4 rounded-2xl border border-dashed border-sky/30 bg-paper p-6 text-center" ]
                        [ p [ class "font-display text-[15px] font-bold" ] [ text "No blocks yet" ]
                        , p [ class "mt-1 font-mono text-xs text-ink/65" ] [ text "Mine the first round — it mints the genesis." ]
                        ]
                    ]

                else
                    [ div [ class "mt-4 space-y-3" ] (List.map blockCard (List.take 3 model.blocks)) ]
               )
            ++ [ scheduleView model.schedule
               , a [ href "/app/rounds", class "mt-3 inline-flex items-center gap-1 self-start font-mono text-[11px] font-bold text-accent hover:underline" ]
                    [ text "View full chain", span [ attribute "aria-hidden" "true" ] [ text "→" ] ]
               ]
        )


blockCard : BlockRow -> Html Msg
blockCard b =
    a [ href "/app/rounds", class "block rounded-2xl border border-sky/20 bg-paper p-3 hover:border-accent/30 hover:bg-paper-2" ]
        [ div [ class "flex items-center justify-between" ]
            [ span [ class "font-display text-sm font-black" ] [ text ("#" ++ String.fromInt b.number) ]
            , span
                [ class
                    ("rounded-full px-2 py-0.5 font-mono text-[10px] font-bold "
                        ++ (if b.status == "closed" then
                                "bg-emerald-50 text-emerald-700"

                            else
                                "bg-sky/20 text-ink/60"
                           )
                    )
                ]
                [ text
                    (if b.status == "closed" then
                        case b.winner of
                            Just winner ->
                                "@" ++ winner

                            Nothing ->
                                "empty"

                     else
                        "open"
                    )
                ]
            ]
        , div [ class "mt-2 grid grid-cols-2 gap-2 font-mono text-[11px]" ]
            [ span [ class "truncate" ]
                [ span [ class "text-ink/60" ] [ text "txs " ]
                , span [ class "font-bold tabular-nums" ]
                    [ text (Maybe.map String.fromInt b.txCount |> Maybe.withDefault "—") ]
                , span [ class "ml-1 text-ink/60" ] [ text "· ticket" ]
                ]
            , span
                [ class "truncate text-right tabular-nums font-bold"
                , title (Maybe.withDefault "" b.winningTicket)
                ]
                [ text
                    (case b.winningTicket of
                        Just ticket ->
                            shortHex (Just ticket) 6 4

                        Nothing ->
                            case b.winningScore of
                                Just score ->
                                    "score " ++ String.fromInt score

                                Nothing ->
                                    "—"
                    )
                ]
            ]
        , case b.prevHash of
            Just prevHash ->
                p [ class "mt-1 truncate font-mono text-[10px] text-ink/60", title prevHash ]
                    [ text ("prev " ++ shortHex (Just prevHash) 6 4) ]

            Nothing ->
                text ""
        ]


scheduleView : Maybe Schedule -> Html Msg
scheduleView maybeSchedule =
    div [ class "mt-3 rounded-2xl border border-ink/8 bg-ink/[0.02] px-3 py-3" ]
        ([ p [ class "font-mono text-[10px] uppercase tracking-widest text-ink/60" ] [ text "Timetable version" ] ]
            ++ (case Maybe.andThen .version maybeSchedule of
                    Nothing ->
                        [ p [ class "mt-1 font-mono text-xs text-ink/60" ] [ text "No version yet — first winner mints v1." ] ]

                    Just version ->
                        scheduleVersionBody version maybeSchedule
               )
        )


scheduleVersionBody : Int -> Maybe Schedule -> List (Html Msg)
scheduleVersionBody version maybeSchedule =
    case maybeSchedule of
        Nothing ->
            []

        Just schedule ->
            [ p [ class "font-mono text-xs font-bold tabular-nums" ]
                [ text
                    ("v"
                        ++ String.fromInt version
                        ++ " · "
                        ++ (Maybe.map (\o -> String.fromInt o ++ "×" ++ String.fromInt o) schedule.latticeOrder
                                |> Maybe.withDefault ""
                           )
                        ++ " · score "
                        ++ (Maybe.map String.fromInt schedule.score |> Maybe.withDefault "—")
                        ++ " · by "
                        ++ Maybe.withDefault "genesis" schedule.winner
                    )
                ]
            , if not (List.isEmpty schedule.cells) then
                div [ class "mt-2 grid grid-cols-3 gap-1" ]
                    (List.map
                        (\c ->
                            div [ class "rounded-lg border border-sky/20 bg-paper-2 px-2 py-1.5 text-center" ]
                                [ p [ class "font-mono text-[9px] text-ink/60" ] [ text c.period ]
                                , p [ class "font-display text-[11px] font-bold leading-none" ] [ text c.hall ]
                                ]
                        )
                        (List.take 6 schedule.cells)
                    )

              else
                text ""
            , p [ class "mt-1 truncate font-mono text-[10px] text-ink/60", title (Maybe.withDefault "" schedule.ticket) ]
                [ text
                    ("ticket "
                        ++ (case schedule.ticket of
                                Just t ->
                                    shortHex (Just t) 10 6

                                Nothing ->
                                    "—"
                           )
                    )
                ]
            ]



-- LEADERBOARD


leaderboardView : Model -> Html Msg
leaderboardView model =
    section [ class "mt-4 rounded-[20px] border border-sky/20 bg-paper-2 p-4 shadow-sm sm:p-5" ]
        ([ div [ class "flex items-center justify-between gap-3" ]
            [ h2 [ class "font-display text-[17px] font-black tracking-tight" ] [ text "Leaderboard" ]
            , a [ href "/app/rounds", class "font-mono text-[11px] font-bold text-accent hover:underline" ] [ text "Full board →" ]
            ]
         , p [ class "mt-1 font-mono text-[11px] text-ink/65" ]
            [ text "Top miners — test wallets don't rank. 1 $PHY per round, 0.5 on invite's first win." ]
         ]
            ++ (if model.leadersLoading then
                    [ div [ class "mt-4 grid gap-2 sm:grid-cols-3" ]
                        (List.map
                            (\_ -> div [ class "h-16 animate-pulse rounded-2xl bg-ink/5" ] [])
                            [ 1, 2, 3 ]
                        )
                    ]

                else if List.isEmpty model.leaders then
                    [ p [ class "mt-4 rounded-xl border border-dashed border-ink/15 bg-paper px-4 py-6 text-center font-mono text-xs text-ink/65" ]
                        [ text "No winners yet — your tap could be first." ]
                    ]

                else
                    [ div [ class "mt-4 divide-y divide-ink/8 overflow-hidden rounded-2xl border border-ink/10" ]
                        (List.indexedMap leaderRow model.leaders)
                    ]
               )
        )


leaderRow : Int -> Leader -> Html Msg
leaderRow index leader =
    let
        medal =
            if index == 0 then
                "bg-amber-400 text-ink"

            else if index == 1 then
                "bg-ink/10 text-ink"

            else if index == 2 then
                "bg-brick/10 text-brick"

            else
                "bg-ink/5 text-ink/60"

        earned =
            Maybe.withDefault 0 (String.toFloat leader.earned)
    in
    div [ class "flex items-center justify-between gap-3 bg-paper-2 px-3 py-3 sm:px-4" ]
        [ div [ class "flex items-center gap-3" ]
            [ span [ class ("grid h-7 w-7 place-items-center rounded-full text-xs font-black " ++ medal) ]
                [ text (String.fromInt (index + 1)) ]
            , span [ class "font-mono text-sm font-black" ] [ text ("@" ++ leader.nickname) ]
            ]
        , span [ class "hidden font-mono text-xs text-ink/65 sm:inline" ]
            [ text ("best " ++ String.fromInt leader.bestScore) ]
        , span [ class "font-mono text-xs" ]
            [ span [ class "font-black" ] [ text (String.fromInt leader.wins ++ " wins") ]
            , span [ class "ml-2 text-emerald-700" ]
                [ text ("+" ++ String.fromFloat earned ++ " $PHY") ]
            ]
        ]



-- GROWTH PULSE


growthPulseView : Model -> Html Msg
growthPulseView model =
    let
        newWallets =
            Maybe.withDefault 0 model.growthNewWallets

        winRate =
            Maybe.withDefault 0 model.growthWinRate

        compounding =
            not model.growthSaturated && newWallets > 5 && winRate > 30

        status =
            if model.growthSaturated then
                { label = "Saturated — consider listing", dot = "bg-amber-500", bg = "bg-amber-50", border = "border-amber-200", text = "text-amber-800" }

            else if compounding then
                { label = "Compounding — invite now", dot = "bg-emerald-500", bg = "bg-emerald-50", border = "border-emerald-200", text = "text-emerald-800" }

            else
                { label = "Steady — keep building", dot = "bg-sky", bg = "bg-sky/10", border = "border-sky/20", text = "text-ink/70" }

        pulse =
            if model.growthSaturated || compounding then
                " animate-pulse"

            else
                ""

        metricCell label maybeValue =
            div [ class "rounded-xl bg-paper-2 px-2.5 py-2 text-center shadow-sm sm:px-3" ]
                [ p [ class "font-mono text-[9px] uppercase tracking-widest text-ink/60" ] [ text label ]
                , p [ class "font-mono text-[15px] font-black tabular-nums text-ink" ]
                    [ text
                        (case maybeValue of
                            Just v ->
                                String.fromInt v

                            Nothing ->
                                if model.growthLoading then
                                    "…"

                                else
                                    "0"
                        )
                    ]
                ]
    in
    div [ class ("mt-3 rounded-2xl border px-3 py-3 shadow-sm sm:px-4 " ++ status.border ++ " " ++ status.bg) ]
        [ div [ class "flex flex-wrap items-center justify-between gap-2" ]
            [ div [ class "flex items-center gap-2" ]
                [ span [ class "font-mono text-[10px] font-bold uppercase tracking-widest text-ink/65" ] [ text "Growth Pulse · 7d" ]
                , if model.growthDegraded then
                    span [ class "rounded-full bg-ink/10 px-2 py-0.5 font-mono text-[10px] text-ink/65" ] [ text "cached" ]

                  else
                    text ""
                ]
            , span
                [ class ("inline-flex items-center gap-1.5 rounded-full border bg-paper-2 px-2.5 py-1 font-mono text-[11px] font-bold " ++ status.border ++ " " ++ status.text)
                ]
                [ span [ class ("h-2 w-2 rounded-full " ++ status.dot ++ pulse), attribute "aria-hidden" "true" ] []
                , text status.label
                ]
            ]
        , div [ class "mt-2 grid grid-cols-3 gap-2" ]
            [ metricCell "New wallets" model.growthNewWallets
            , metricCell "Slips posted" model.growthSlips7d
            , div [ class "rounded-xl bg-paper-2 px-2.5 py-2 text-center shadow-sm sm:px-3" ]
                [ p [ class "font-mono text-[9px] uppercase tracking-widest text-ink/60" ] [ text "Win rate" ]
                , p [ class "font-mono text-[15px] font-black tabular-nums text-ink" ]
                    [ text
                        (case model.growthWinRate of
                            Just v ->
                                String.fromInt v ++ "%"

                            Nothing ->
                                if model.growthLoading then
                                    "…"

                                else
                                    "0%"
                        )
                    ]
                ]
            ]
        , div [ class "mt-1.5 flex flex-wrap items-center justify-between gap-1 font-mono text-[10px] leading-none" ]
            [ span [ class "text-ink/60" ] [ text "invite drives wallets · slips drive tx · wins drive chain" ]
            , button [ onClick RefreshGrowth, class "font-bold text-ink/60 hover:text-ink" ] [ text "↻ refresh" ]
            ]
        ]
